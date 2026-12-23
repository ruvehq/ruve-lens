import { createReadStream, existsSync, lstatSync, readdirSync, readFileSync, realpathSync } from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { createInterface } from "node:readline";
import { Reader } from "./adapters.js";
import { agents } from "./types.js";
export function projectRoot(cwd) {
    const start = realpathSync(cwd);
    for (let dir = start;; dir = dirname(dir)) {
        if (existsSync(join(dir, ".git")))
            return dir;
        if (dirname(dir) === dir)
            return start;
    }
}
export function inspect(root) {
    function available(path, directory = false) {
        let cursor = root;
        try {
            for (const segment of path.split("/")) {
                cursor = join(cursor, segment);
                if (lstatSync(cursor).isSymbolicLink())
                    return false;
            }
            const stat = lstatSync(cursor);
            return directory ? stat.isDirectory() && readdirSync(cursor).length > 0 : stat.isFile();
        }
        catch {
            return false;
        }
    }
    const instructions = ["AGENTS.md", "CLAUDE.md", ".claude/CLAUDE.md", ".github/copilot-instructions.md"].filter(p => available(p));
    let testSetup = ["pytest.ini", "vitest.config.ts", "jest.config.js", "tox.ini"].some(p => available(p));
    if (available("package.json") && lstatSync(join(root, "package.json")).size < 1_000_000) {
        try {
            testSetup ||= typeof JSON.parse(readFileSync(join(root, "package.json"), "utf8"))?.scripts?.test === "string";
        }
        catch { /* Ignore unreadable or malformed metadata. */ }
    }
    return {
        instructions, testSetup,
        skills: [".claude/skills", ".github/skills", ".agents/skills"].some(p => available(p, true)),
        ci: available(".github/workflows", true) || available(".gitlab-ci.yml"),
        gitHistory: available(".git/logs/HEAD")
    };
}
function belongs(root, cwd) {
    if (!isAbsolute(cwd))
        return false;
    const path = existsSync(cwd) ? realpathSync(cwd) : resolve(cwd);
    const rel = relative(root, path);
    if (isAbsolute(rel) || rel === ".." || rel.startsWith(".." + sep))
        return false;
    for (let dir = path; dir !== root && dirname(dir) !== dir; dir = dirname(dir)) {
        if (existsSync(join(dir, ".git")))
            return false;
    }
    return true;
}
// The standard stores contain one level of project or session directories.
// Explicit input can also be a single log. Never descend through symlinks.
function candidates(path, standard) {
    const stat = lstatSync(path);
    if (stat.isSymbolicLink())
        return [];
    if (stat.isFile())
        return path.endsWith(".jsonl") ? [path] : [];
    if (!stat.isDirectory())
        return [];
    const found = [];
    function walk(dir, depth) {
        for (const entry of readdirSync(dir, { withFileTypes: true })) {
            const child = join(dir, entry.name);
            if (entry.isFile() && entry.name.endsWith(".jsonl") &&
                (standard !== "copilot-cli" || entry.name === "events.jsonl"))
                found.push(child);
            if (depth && entry.isDirectory() && !["subagents", ".git", "node_modules"].includes(entry.name))
                walk(child, depth - 1);
        }
    }
    walk(path, standard ? 1 : 2);
    return found.sort();
}
export async function discover({ root, source, agent }) {
    const sessions = new Map();
    const locations = new Map();
    const coverage = { matched: 0, partial: 0, unreadable: 0, unrecognized: 0, duplicates: 0, stores: [] };
    const stores = {
        "claude-code": join(process.env.CLAUDE_CONFIG_DIR || join(homedir(), ".claude"), "projects"),
        "copilot-cli": join(process.env.COPILOT_HOME || join(homedir(), ".copilot"), "session-state")
    };
    const files = [];
    const diagnostics = { outsideProject: 0, missingDirectory: 0, wrongAgent: 0, noActivity: 0,
        candidates: 0, missingStores: [] };
    if (source)
        files.push(...candidates(resolve(source)));
    else
        for (const key of agents) {
            if (agent && key !== agent)
                continue;
            if (!existsSync(stores[key])) {
                diagnostics.missingStores.push(key);
                continue;
            }
            coverage.stores.push(key);
            try {
                files.push(...candidates(stores[key], key));
            }
            catch {
                coverage.unreadable++;
            }
        }
    diagnostics.candidates = files.length;
    for (const file of files) {
        const reader = new Reader();
        try {
            const stream = createReadStream(file);
            let line = 0;
            let matched = false;
            try {
                for await (const raw of createInterface({ input: stream, crlfDelay: Infinity })) {
                    reader.add(raw, ++line);
                    if (reader.cwd && !matched) {
                        if (!belongs(root, reader.cwd)) {
                            diagnostics.outsideProject++;
                            break;
                        }
                        matched = true;
                    }
                }
            }
            finally {
                stream.destroy();
            }
            if (!reader.cwd) {
                if (reader.agent)
                    diagnostics.missingDirectory++;
                coverage.unrecognized++;
                continue;
            }
            if (!matched)
                continue;
            if (agent && reader.agent !== agent) {
                diagnostics.wrongAgent++;
                continue;
            }
            const session = reader.finish(relative(root, file));
            if (!session) {
                diagnostics.noActivity++;
                coverage.unrecognized++;
                continue;
            }
            if (source && !coverage.stores.includes(session.agent))
                coverage.stores.push(session.agent);
            const prior = sessions.get(session.id);
            if (prior) {
                coverage.duplicates++;
                if (session.events.length <= prior.events.length)
                    continue;
            }
            locations.set(session.id, file);
            sessions.set(session.id, session);
        }
        catch {
            coverage.unreadable++;
        }
    }
    const ordered = [...sessions.values()].sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
    coverage.matched = ordered.length;
    coverage.partial = ordered.filter(s => s.partial).length;
    const history = agents.filter(key => !agent || agent === key).map(key => {
        const rows = ordered.filter(s => s.agent === key);
        const dates = rows.map(s => new Date(s.events.at(-1).at).toISOString().slice(0, 10)).sort();
        return { agent: key, matched: rows.length, partial: rows.filter(s => s.partial).length,
            earliest: dates[0] ?? null, latest: dates.at(-1) ?? null };
    });
    const latest = history.flatMap(h => h.latest ?? []).sort().at(-1);
    return { sessions: ordered, coverage, diagnostics, history, latest, locations, project: basename(root), artifacts: inspect(root) };
}

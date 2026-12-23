#!/usr/bin/env node
import { planSnapshot, snapshot } from "./delivery.js";
import { readFileSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { assess, date } from "./assessment.js";
import { demo } from "./demo.js";
import { discover, projectRoot } from "./discovery.js";
import { openReport } from "./open.js";
import { html } from "./report.js";
import { rules } from "./rules.js";
import { agents, framework } from "./types.js";
const help = `Ruve Lens · deterministic local practice reports
  ruve-lens [analyze] [--days 30] [--as-of YYYY-MM-DD | --latest] [--baseline YYYY-MM-DD] [--agent claude-code|copilot-cli]
                      [--source <file-or-directory>] [--format html|json] [--output <new-file>] [--no-open]
                      [--prs merged.json] [--runs runs.json] [--plans plans.json]
  ruve-lens --version Show installed version
  ruve-lens --quiet   Request a local report without printing paths or findings
  ruve-lens demo      Run a synthetic example
  ruve-lens doctor    Preview source coverage and dates without writing a report
  ruve-lens explain [indicator]
  ruve-lens evidence <session-id> [--source <file-or-directory>]
JSON defaults to stdout. Dates use UTC. Reports never overwrite existing files.`;
function reports() {
    const home = homedir();
    const base = process.platform === "win32" ? process.env.LOCALAPPDATA || join(home, "AppData", "Local")
        : process.platform === "darwin" ? join(home, "Library", "Application Support")
            : process.env.XDG_DATA_HOME || join(home, ".local", "share");
    const dir = join(base, "ruve-lens", "reports");
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    return mkdtempSync(join(dir, "report-"));
}
async function main() {
    const { positionals, values } = parseArgs({ allowPositionals: true, options: {
            plans: { type: "string" }, prs: { type: "string" }, runs: { type: "string" },
            baseline: { type: "string" }, latest: { type: "boolean" }, days: { type: "string" }, "as-of": { type: "string" }, agent: { type: "string" }, source: { type: "string" },
            format: { type: "string", default: "html" }, output: { type: "string" }, "no-open": { type: "boolean" },
            quiet: { type: "boolean" }, version: { type: "boolean", short: "v" }, help: { type: "boolean", short: "h" }
        } });
    const [command = "analyze", id] = positionals;
    if (values.version) {
        const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
        return console.log(pkg.version);
    }
    if (values.quiet && (command !== "analyze" || values.format !== "html" || values["no-open"]))
        throw new Error("Use --quiet only when opening an HTML report.");
    if (values.help)
        return console.log(help);
    if (!["analyze", "doctor", "evidence", "explain", "demo"].includes(command) ||
        positionals.length > (["explain", "evidence"].includes(command) ? 2 : 1))
        throw new Error(help);
    if (values.baseline !== undefined && !["doctor", "analyze", "demo"].includes(command))
        throw new Error("Use --baseline with analyze, doctor or demo.");
    if (command === "explain") {
        const rule = rules.find(r => r.id === id);
        if (id && !rule)
            throw new Error("Unknown indicator. Run ruve-lens explain to list indicators.");
        if (!rule)
            return console.log(rules.map(r => r.id + "  " + r.title).join("\n"));
        return console.log([rule.title + " · " + rule.classification + " · v" + framework, "Eligible " + rule.eligible + ".",
            rule.condition, rule.limitation, rule.action, "Direction " + rule.direction + ".",
            "Directional rules use an 80% favorable threshold with at least five eligible sessions."].join("\n"));
    }
    const days = Number(values.days ?? 30);
    if (values.latest && (values["as-of"] !== undefined || !["doctor", "analyze"].includes(command)))
        throw new Error("Use --latest with analyze or doctor instead of --as-of.");
    let asOf = values["as-of"] ?? (command === "demo" ? "2026-04-30" : date(Date.now()));
    const agent = values.agent;
    if (agent !== undefined && !agents.includes(agent))
        throw new Error("Expected --agent claude-code or copilot-cli.");
    if (!["html", "json"].includes(values.format))
        throw new Error("Expected --format html or json.");
    if (values.source === "" || values.output === "")
        throw new Error("Expected a nonempty path.");
    if (values.output && values.format === "html" && !/\.html?$/i.test(values.output))
        throw new Error("HTML output must end with .html or .htm.");
    if (command === "demo" && values.source)
        throw new Error("Demo uses synthetic data only.");
    if (!["analyze", "doctor"].includes(command) && (values.plans !== undefined || values.prs !== undefined || values.runs !== undefined))
        throw new Error("Snapshot flags require analyze or doctor.");
    const input = command === "demo" ? demo(days, asOf, agent) :
        await discover({ root: projectRoot(process.cwd()), source: values.source, agent });
    if (command === "evidence" && "locations" in input) {
        const path = id && input.locations.get(id);
        if (!path)
            throw new Error("No matching session ID. Use the original project and source.");
        return console.log(JSON.stringify(path));
    }
    const discovery = "diagnostics" in input ? input : undefined;
    if (values.latest && discovery?.latest)
        asOf = discovery.latest;
    const delivery = "delivery" in input ? input.delivery : { plans: planSnapshot(values.plans), prs: snapshot("prs", values.prs), runs: snapshot("runs", values.runs) };
    const result = assess({ ...input, days, asOf, delivery, baseline: values.baseline });
    const { coverage, artifacts, planning } = result;
    const hint = !coverage.current && discovery?.latest ?
        "Latest matching session ended " + discovery.latest + ". Run ruve-lens --latest with the same source and agent options." : undefined;
    if (command === "doctor" && discovery) {
        const { diagnostics, history } = discovery;
        const guidance = delivery?.plans || delivery?.prs ? [...planning.guidance] : [];
        if (!diagnostics.candidates)
            guidance.push("No JSONL candidates. Check CLAUDE_CONFIG_DIR, COPILOT_HOME or --source.");
        if (diagnostics.missingDirectory)
            guidance.push("Some logs lack a working directory. Use original session logs with project metadata.");
        if (diagnostics.outsideProject)
            guidance.push("Other projects were skipped. Run from the checkout used for the session.");
        if (diagnostics.noActivity)
            guidance.push("Some logs have no supported activity. Check the client version and transcript format.");
        if (!coverage.matched)
            guidance.unshift("No matching sessions. Run inside the project and check --source and recorded working directories.");
        else if (hint)
            guidance.unshift(hint);
        if (coverage.excludedPartial)
            guidance.unshift("Incomplete sessions excluded. Check tool completions and export complete logs.");
        const summary = ({ evidence, ...counts }) => counts;
        const sources = result.delivery.map(({ source, supplied, accepted, skipped, duplicates, current, previous }) => ({ source, supplied, accepted, skipped, duplicates, current: current.total, previous: previous.total }));
        return console.log(JSON.stringify({ framework, window: result.window, baselineThrough: result.comparison?.through, diagnostics, history, coverage, artifacts, sources, guidance, planning: { ...planning,
                current: summary(planning.current), previous: summary(planning.previous) } }, null, 2));
    }
    const json = values.format === "json";
    const content = json ? JSON.stringify(result, null, 2) : html(result, command === "demo", hint);
    if (json && !values.output)
        return console.log(content);
    const path = values.output ? resolve(values.output) : join(reports(), "index.html");
    writeFileSync(path, content + "\n", { flag: "wx", mode: 0o600 });
    if (values.quiet)
        return openReport(path, true);
    console.log("Ruve Lens · " + result.coverage.current + " sessions · " + result.strengths.length +
        " strengths · " + result.priorities.length + " next steps\n" + path);
    if (result.comparison)
        console.log("Baseline " + result.window.previousFrom + " through " + result.comparison.through +
            " UTC · " + coverage.previous + " sessions");
    if (hint)
        console.log(hint);
    if (values.latest)
        console.log(discovery?.latest ? "Window ends " + asOf + " UTC" : "No matching sessions. Using today. Run ruve-lens doctor.");
    if (planning.supplied || delivery?.prs) {
        const c = planning.current;
        console.log("Merged PRs " + (c.merged ?? "—") + " · approvals " + c.approvals + " · histories " + c.histories +
            " · median hours " + (c.medianHours ?? "—") + " · revised % " + (c.revisedPercent ?? "—"));
        for (const [reason, n] of Object.entries(c.reasons))
            console.log(n + " × " + reason);
        for (const tip of planning.guidance)
            console.log(tip);
    }
    if (!json && !values["no-open"])
        openReport(path);
}
main().catch(error => {
    if (process.argv.includes("--quiet"))
        console.error("Lens could not create the report. Run ruve-lens in a private terminal.");
    else
        console.error(error instanceof Error ? error.message : "Unable to read session data.");
    process.exitCode = 1;
});

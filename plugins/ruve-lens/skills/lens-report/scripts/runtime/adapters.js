import { createHash } from "node:crypto";
function fields(x) {
    return typeof x === "object" && x !== null && !Array.isArray(x) ? x : {};
}
function str(x) {
    return typeof x === "string" ? x : "";
}
export function digest(...parts) {
    return createHash("sha256").update(JSON.stringify(parts)).digest("hex").slice(0, 16);
}
function timestamp(x) {
    const s = str(x);
    return /(?:Z|[+-]\d\d:\d\d)$/.test(s) ? Date.parse(s) : NaN;
}
const verification = /^(?:(?:npm|pnpm|yarn|bun)(?: run)? (?:test|lint|build|typecheck|check)(?::[\w-]+)?|(?:npx |bunx )?(?:jest|vitest|tsc|eslint|playwright test)|(?:uv run |poetry run )?(?:python3? -m (?:pytest|unittest)|pytest|ruff check|mypy)|go (?:test|build|vet)|cargo (?:test|check|build|clippy)|(?:\.\/)?(?:gradlew?|mvnw?) (?:clean )?(?:test|check|verify|build|package)|make (?:test|check|build))(?=\s|$)/;
export function commandKind(raw) {
    const command = raw.trim().replace(/\s+/g, " ");
    if (/[\n\r;|&\x60<>$]/.test(raw))
        return "tool";
    if (/^git commit(?: |$)/.test(command) && !/(?:^| )--(?:dry-run|help)(?: |$)| -h(?: |$)/.test(command))
        return "commit";
    if (verification.test(command))
        return "check";
    if (/^git (?:diff|show)(?: |$)/.test(command))
        return "review";
    if (/^(?:cat|ls|rg|grep|find|head|tail|sed -n)(?: |$)/.test(command))
        return "read";
    return "tool";
}
function tool(name, args) {
    const n = name.toLowerCase();
    const cmd = str(args.command);
    const path = str(args.file_path ?? args.path ?? args.notebook_path);
    let kind = "tool";
    if (["edit", "multiedit", "write", "notebookedit", "create", "str_replace", "apply_patch", "insert"].includes(n))
        kind = "edit";
    if (["read", "grep", "glob", "view", "search", "list_dir"].includes(n))
        kind = "read";
    if (["enterplanmode", "exitplanmode", "todowrite", "update_plan"].includes(n))
        kind = "plan";
    if (["bash", "powershell", "shell"].includes(n))
        kind = commandKind(cmd);
    return { kind, operation: digest(n, cmd.trim(), path), ...(path ? { file: digest(path) } : {}) };
}
function request(text) {
    return {
        criteria: /\b(?:acceptance criteria|must|should|expected (?:result|behavior)|verify|run (?:the )?tests|success criteria|done when)\b/i.test(text),
        steering: /\b(?:instead|change|only|keep|stop|revert|don't|do not|avoid|try|fix|use)\b/i.test(text)
    };
}
function counts(values) {
    const usage = {};
    const mapping = {
        input: values.input_tokens ?? values.inputTokens,
        output: values.output_tokens ?? values.outputTokens,
        cacheRead: values.cache_read_input_tokens ?? values.cacheReadTokens,
        cacheWrite: values.cache_creation_input_tokens ?? values.cacheWriteTokens
    };
    for (const [key, value] of Object.entries(mapping)) {
        if (typeof value === "number" && Number.isSafeInteger(value) && value >= 0)
            usage[key] = value;
    }
    return usage;
}
function sum(rows) {
    const total = {};
    for (const row of rows) {
        for (const key of Object.keys(row))
            total[key] = (total[key] ?? 0) + row[key];
    }
    return total;
}
// Normalize each line immediately. Never keep a transcript, tool output or prompt.
export class Reader {
    agent;
    cwd = "";
    sessionId = "";
    lines = [];
    ids = new Map();
    partial = false;
    add(raw, line) {
        if (!raw.trim())
            return;
        let row;
        try {
            row = fields(JSON.parse(line === 1 ? raw.replace(/^\uFEFF/, "") : raw));
        }
        catch {
            this.partial = true;
            return;
        }
        const type = str(row.type);
        if (!type) {
            this.partial = true;
            return;
        }
        const data = fields(row.data);
        const msg = fields(row.message);
        const claude = ["user", "assistant", "system"].includes(type);
        const copilot = type === "session.start" || type === "user.message" || type === "assistant.message"
            || type === "tool.execution_start" || type === "tool.execution_complete" || type === "assistant.usage"
            || type === "session.shutdown" || type === "session.mode_changed" || type === "session.compaction_complete";
        if (!claude && !copilot)
            return;
        const agent = claude ? "claude-code" : "copilot-cli";
        if (this.agent && agent !== this.agent) {
            this.partial = true;
            return;
        }
        this.agent = agent;
        if (row.isSidechain || data.parentToolCallId)
            return;
        this.cwd ||= str(claude ? row.cwd : fields(data.context).cwd);
        this.sessionId ||= str(claude ? row.sessionId : data.sessionId);
        const uuid = str(claude ? row.uuid : row.id);
        if (uuid && this.ids.has(uuid))
            return;
        const at = timestamp(row.timestamp);
        if (!Number.isFinite(at)) {
            this.partial = true;
            return;
        }
        const record = { line, uuid, at, parent: str(row.parentUuid), events: [], results: [], calls: new Map() };
        this.lines.push(record);
        if (uuid)
            this.ids.set(uuid, record);
        function emit(kind, details = {}) {
            const event = { line, at, kind, ...details };
            record.events.push(event);
            return event;
        }
        function start(call) {
            const id = str(call.toolCallId ?? call.id);
            const details = tool(str(call.name ?? call.toolName), fields(call.input ?? call.arguments));
            const e = emit(details.kind, details);
            if (id)
                record.calls.set(id, e);
        }
        if (claude) {
            if (type === "system" && row.subtype === "compact_boundary")
                emit("compaction");
            if (type === "assistant") {
                emit("message");
                record.usage = counts(fields(msg.usage));
                record.messageId = str(msg.id);
            }
            const blocks = Array.isArray(msg.content) ? msg.content.map(fields) : [];
            for (const block of blocks) {
                if (type === "assistant" && block.type === "tool_use")
                    start(block);
                if (type === "user" && block.type === "tool_result") {
                    record.results.push({ id: str(block.tool_use_id), ok: block.is_error === undefined ? true : typeof block.is_error === "boolean" ? !block.is_error : undefined });
                }
            }
            if (type === "user" && !record.results.length && !row.isMeta) {
                const text = str(msg.content) || blocks.filter(b => b.type === "text").map(b => str(b.text)).join(" ");
                if (text)
                    emit("request", request(text));
            }
        }
        else {
            switch (type) {
                case "user.message":
                    emit("request", request(str(data.content)));
                    break;
                case "assistant.message":
                    emit("message");
                    record.messageId = str(data.messageId);
                    record.usage = counts({ outputTokens: data.outputTokens });
                    break;
                case "tool.execution_start":
                    start(data);
                    break;
                case "tool.execution_complete":
                    record.results.push({ id: str(data.toolCallId), ok: typeof data.success === "boolean" ? data.success : undefined });
                    break;
                case "session.mode_changed":
                    if (data.newMode === "plan" || data.mode === "plan")
                        emit("plan");
                    break;
                case "session.compaction_complete":
                    emit("compaction");
                    break;
                case "assistant.usage":
                    record.messageId = str(data.messageId);
                    record.usage = counts(data);
                    break;
                case "session.shutdown": {
                    const models = Object.values(fields(data.modelMetrics)).map(m => counts(fields(fields(m).usage)));
                    record.shutdown = models.length ? sum(models) : counts(fields(data.usage));
                    break;
                }
            }
        }
    }
    finish(fallback) {
        if (!this.agent)
            return;
        let records = this.lines;
        // In a branched Claude transcript follow the last conversation leaf.
        if (this.agent === "claude-code") {
            let leaf = records.findLast(r => r.events.length || r.results.length);
            const chain = new Set();
            while (leaf && !chain.has(leaf)) {
                chain.add(leaf);
                leaf = this.ids.get(leaf.parent);
            }
            if (leaf)
                this.partial = true;
            const roots = records.filter(r => r.uuid && !r.parent);
            if (roots.length > 1 && records.some(r => r.parent))
                this.partial = true;
            if (chain.size > 1 && roots.length === 1 && records.every(r => r.uuid) && records.every(r => !r.parent || this.ids.has(r.parent))) {
                records = records.filter(r => chain.has(r));
            }
        }
        const calls = new Map();
        const byMessage = new Map();
        const events = [];
        let shutdown;
        for (const r of records) {
            for (const [id, e] of r.calls)
                calls.set(id, e);
            for (const result of r.results) {
                const e = calls.get(result.id);
                if (e) {
                    e.ok = result.ok;
                    e.resultLine = r.line;
                }
                else
                    this.partial = true;
            }
            if (r.shutdown)
                shutdown = r.shutdown;
            if (r.usage) {
                const key = r.messageId || String(r.line);
                byMessage.set(key, { ...byMessage.get(key), ...r.usage });
            }
            events.push(...r.events);
        }
        if (!events.length)
            return;
        const missingResults = events.filter(e => e.operation && e.resultLine === undefined).length;
        const unknownResults = events.filter(e => e.operation && e.resultLine !== undefined && e.ok === undefined).length;
        if (missingResults || unknownResults)
            this.partial = true;
        const usage = { ...sum(byMessage.values()), ...shutdown };
        return { id: digest(this.agent, this.sessionId || fallback), agent: this.agent, partial: this.partial, events, usage, missingResults, unknownResults };
    }
}

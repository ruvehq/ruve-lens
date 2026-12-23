import { normalize, normalizePlans } from "./delivery.js";
import { Reader } from "./adapters.js";
import { agents, day } from "./types.js";
// Synthetic, fixed events exercise both adapters and the production rules.
export function demo(days = 30, asOf = "2026-04-30", agent) {
    const sessions = [];
    const end = Date.parse(asOf + "T00:00:00Z") + day;
    if (!Number.isFinite(end) || !Number.isInteger(days) || days < 1 || days > 366)
        throw new Error("Invalid date or window.");
    for (let i = 0; i < 48; i++) {
        const reader = new Reader();
        const claude = i % 2 === 0;
        const sessionId = "example-" + i;
        let line = 0;
        const time = end - Math.floor((i + 0.5) * days * day / 24);
        const before = i >= 24;
        const j = (i % 24 * 7) % 24;
        function add(row) {
            const timestamp = new Date(time + line * 23_000).toISOString();
            reader.add(JSON.stringify({ timestamp, sessionId, ...row }), ++line);
        }
        if (!claude)
            add({ type: "session.start", data: { sessionId } });
        function prompt(content) {
            add(claude ? { type: "user", message: { content } } : { type: "user.message", data: { content } });
        }
        function call(name, command = "", ok = true) {
            const id = "tool-" + line;
            const args = command ? { command } : { path: "example.ts" };
            if (claude) {
                add({ type: "assistant", message: { content: [{ type: "tool_use", id, name, input: args }],
                        usage: { input_tokens: 700 + 8 * j, output_tokens: 129 + j, cache_read_input_tokens: 600 } } });
                add({ type: "user", message: { content: [{ type: "tool_result", tool_use_id: id, is_error: !ok }] } });
            }
            else {
                add({ type: "tool.execution_start", data: { toolName: name, toolCallId: id, arguments: args } });
                add({ type: "tool.execution_complete", data: { toolCallId: id, success: ok } });
            }
        }
        prompt(i % 3 ? "Add tests. Verify the result." : "Update the example.");
        if (j < (before ? 5 : 11))
            call(claude ? "TodoWrite" : "update_plan");
        if (j !== 4 && j !== 9)
            call(claude ? "Read" : "view");
        call("edit");
        if (j % 4 === 0) {
            call("bash", "npm test", false);
            if (j % 8 === 0) {
                call("bash", "npm test", false);
                prompt("Try a smaller change instead.");
            }
            call("edit");
        }
        if ((j * 5) % 24 < (before ? 10 : 16))
            call("bash", "npm test", j !== 2 && j !== 5);
        if (j % 5 === 0)
            call("bash", "git diff");
        if (j % 3 !== 1)
            call("bash", "git commit -m example");
        if (j % 9 === 0)
            add(claude ? { type: "system", subtype: "compact_boundary" } : { type: "session.compaction_complete" });
        if (!claude)
            add({ type: "assistant.message", data: { outputTokens: 440 + j * 12 } });
        const session = reader.finish(sessionId);
        if (!agent || session.agent === agent)
            sessions.push(session);
    }
    return { days, asOf, delivery: syntheticDelivery(days, asOf), project: "payments-service", sessions,
        coverage: { matched: sessions.length, partial: 0, unreadable: 0, unrecognized: 0, duplicates: 0, stores: agent ? [agent] : [...agents] },
        artifacts: { instructions: ["CLAUDE.md", "AGENTS.md"], testSetup: true, skills: false, ci: true, gitHistory: true } };
}
function syntheticDelivery(days, asOf) {
    const end = Date.parse(asOf + "T00:00:00Z") + day;
    const dates = Array.from({ length: 20 }, (_, i) => end - (i + 0.5) * days * day / 10);
    return {
        plans: normalizePlans(dates.map((at, i) => ({ number: i + 1,
            approvedAt: i % 10 === 9 ? null : new Date(at - (i + 10) * 3600000).toISOString(),
            specRevisions: i % 10 === 8 ? undefined : i % 10 < (i < 10 ? 2 : 4) ? [new Date(at - 3600000).toISOString()] : [] }))),
        prs: normalize("prs", dates.map((at, i) => ({ number: i + 1, mergedAt: new Date(at).toISOString(),
            createdAt: new Date(at - (i % 10 + (i < 10 ? 4 : 9)) * 3600000).toISOString() }))),
        runs: normalize("runs", dates.map((at, i) => ({ databaseId: i + 1, createdAt: new Date(at).toISOString(),
            conclusion: i % 10 < (i < 10 ? 7 : 9) ? "success" : "failure" })))
    };
}

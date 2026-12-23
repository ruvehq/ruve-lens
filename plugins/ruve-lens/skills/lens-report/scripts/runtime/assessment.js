import { delivery, planning } from "./delivery.js";
import { agents, day, framework } from "./types.js";
import { rules } from "./rules.js";
export function date(ms) {
    return new Date(ms).toISOString().slice(0, 10);
}
function measure(rule, sessions, includeEvents) {
    let total = 0, hits = 0;
    const evidence = [];
    for (const session of sessions) {
        if (session.partial)
            continue;
        const match = rule.evaluate(session.events);
        if (!match)
            continue;
        total++;
        if (match.hit)
            hits++;
        if (includeEvents)
            evidence.push({
                hit: match.hit,
                events: match.anchors.map(e => ({
                    agent: session.agent, session: session.id, at: new Date(e.at).toISOString(),
                    line: e.line, resultLine: e.resultLine, kind: e.kind
                }))
            });
    }
    return { hits, total, rate: total ? Math.round(hits * 100 / total) : null, evidence };
}
function resourceSummary(sessions) {
    const durations = sessions.map(s => {
        let activeMs = 0;
        for (let i = 1; i < s.events.length; i++) {
            const gap = s.events[i].at - s.events[i - 1].at;
            if (gap > 0 && gap <= 5 * 60_000)
                activeMs += gap;
        }
        return {
            id: s.id, agent: s.agent, activeSeconds: Math.round(activeMs / 1000),
            elapsedSeconds: Math.round(Math.max(0, s.events.at(-1).at - s.events[0].at) / 1000),
            tokens: s.usage, partial: s.partial,
            missingResults: s.missingResults ?? 0, unknownResults: s.unknownResults ?? 0
        };
    });
    const byAgent = agents.map(agent => {
        const rows = durations.filter(d => d.agent === agent);
        const active = rows.map(d => d.activeSeconds).sort((a, b) => a - b);
        function usage(key) {
            const nums = rows.flatMap(r => r.tokens[key] ?? []);
            return { total: nums.length ? nums.reduce((a, b) => a + b, 0) : null, reporting: nums.length };
        }
        return {
            agent, sessions: rows.length, partial: rows.filter(r => r.partial).length,
            missingResults: rows.reduce((n, r) => n + r.missingResults, 0),
            unknownResults: rows.reduce((n, r) => n + r.unknownResults, 0),
            input: usage("input"), output: usage("output"),
            cacheRead: usage("cacheRead"), cacheWrite: usage("cacheWrite"),
            medianActiveSeconds: active.length ? Math.round((active[Math.floor((active.length - 1) / 2)] + active[Math.floor(active.length / 2)]) / 2) : null
        };
    }).filter(r => r.sessions);
    return { byAgent, sessions: durations };
}
function tokenComparison(current, previous) {
    return agents.flatMap(agent => {
        function sample(rows, field) {
            const sessions = rows.filter(s => s.agent === agent);
            const complete = sessions.filter(s => !s.partial);
            const values = complete.flatMap(s => s.usage[field] ?? []).sort((a, b) => a - b);
            const n = values.length;
            return { sessions: sessions.length, complete: complete.length, reporting: n,
                median: n ? (values[Math.floor((n - 1) / 2)] + values[Math.floor(n / 2)]) / 2 : null };
        }
        return ["input", "output"].map(field => {
            const a = sample(current, field), b = sample(previous, field);
            const delta = a.reporting >= 5 && b.reporting >= 5 ? a.median - b.median : null;
            const largest = current.filter(s => s.agent === agent && !s.partial && s.usage[field] !== undefined)
                .sort((x, y) => y.usage[field] - x.usage[field])[0];
            const inspect = delta !== null && delta > 0 && largest ? largest.id : null;
            return { agent, field, current: a, previous: b, delta, inspect };
        }).filter(r => r.current.sessions || r.previous.sessions);
    });
}
export function assess(input) {
    const { days, asOf, project, artifacts, coverage } = input;
    const end = Date.parse(asOf + "T00:00:00Z") + day;
    if (!Number.isSafeInteger(days) || days < 1 || days > 366 || !Number.isFinite(end) || date(end - day) !== asOf)
        throw new Error("Expected --days 1 through 366 and --as-of YYYY-MM-DD (UTC).");
    const start = end - days * day;
    const sessions = [...input.sessions].filter(s => s.events.length).sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
    function window(from, until) {
        return sessions.filter(s => {
            const at = s.events.at(-1).at;
            return from <= at && at < until;
        });
    }
    const current = window(start, end);
    const priorEnd = input.baseline === undefined ? start : Date.parse(input.baseline + "T00:00:00Z") + day;
    if (!Number.isFinite(priorEnd) || priorEnd > start ||
        (input.baseline !== undefined && date(priorEnd - day) !== input.baseline))
        throw new Error("Expected --baseline YYYY-MM-DD ending before the current window starts.");
    const previous = window(priorEnd - days * day, priorEnd);
    const weeks = [];
    for (let from = start; from < end; from += 7 * day) {
        const until = Math.min(from + 7 * day, end);
        weeks.push({ from: date(from), through: date(until - day), sessions: window(from, until) });
    }
    const indicators = rules.map(({ evaluate, ...definition }) => {
        const rule = { evaluate, ...definition };
        const { evidence, ...now } = measure(rule, current, true);
        const prior = measure(rule, previous, !!input.baseline);
        const delta = now.total >= 5 && prior.total >= 5 ? now.rate - prior.rate : null;
        const weekly = weeks.map(w => {
            const { hits, total, rate } = measure(rule, w.sessions, false);
            return { from: w.from, through: w.through, hits, total, rate };
        });
        const descriptive = rule.direction === "context";
        const good = rule.direction === "lower" ? now.total - now.hits : now.hits;
        const status = !now.total ? "unavailable" : descriptive || now.total < 5 ? "observation"
            : good / now.total >= 0.8 ? "strength" : "opportunity";
        const trend = delta === null ? "insufficient history" : !delta ? "stable" :
            descriptive ? (delta > 0 ? "increased" : "decreased") :
                (delta > 0) === (rule.direction === "higher") ? "improving" : "declining";
        const summary = !now.total ? "No eligible sessions." :
            now.hits + " of " + now.total + " eligible sessions " + rule.matched + ".";
        const byAgent = agents.map(agent => {
            function sample(rows) {
                const subset = rows.filter(s => s.agent === agent);
                const { hits, total, rate } = measure(rule, subset, false);
                return { sessions: subset.length, partial: subset.filter(s => s.partial).length, hits, total, rate };
            }
            const a = sample(current), b = sample(previous);
            return { agent, current: a, previous: b, delta: a.total >= 5 && b.total >= 5 ? a.rate - b.rate : null };
        }).filter(x => x.current.sessions || x.previous.sessions);
        const stage = ["Outcomes", "Friction"].includes(rule.group) ? "Lagging" :
            rule.group === "Resources" ? "Context" : "Leading";
        return { ...definition, stage, byAgent, summary, status, current: now, previous: { hits: prior.hits, total: prior.total, rate: prior.rate },
            delta, trend, weekly, evidence, good,
            ...(input.baseline ? { baselineEvidence: prior.evidence } : {}) };
    });
    // Ties retain the published registry order. Never prioritize text heuristics.
    const strengths = indicators.filter(i => i.status === "strength").sort((a, b) => b.good - a.good)
        .slice(0, 3).map(i => i.id);
    const priorities = indicators.filter(i => i.status === "opportunity")
        .sort((a, b) => (b.current.total - b.good) - (a.current.total - a.good)).slice(0, 3).map(i => i.id);
    const partial = current.filter(s => s.partial).length;
    return {
        planning: planning(input.delivery ?? {}, start, end, priorEnd),
        delivery: delivery(input.delivery ?? {}, start, end, priorEnd),
        framework, project, window: { from: date(start), through: asOf, days, previousFrom: date(priorEnd - days * day) },
        coverage: { ...coverage, current: current.length, previous: previous.length, excludedPartial: partial },
        artifacts, strengths, priorities, indicators, resources: resourceSummary(current),
        ...(input.baseline ? { comparison: { through: input.baseline, partial: previous.filter(s => s.partial).length,
                sessions: resourceSummary(previous).sessions, tokens: tokenComparison(current, previous) } } : {})
    };
}

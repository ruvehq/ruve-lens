import { lstatSync, readFileSync } from "node:fs";
function instant(value) {
    if (typeof value !== "string" || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z$/.test(value))
        return NaN;
    const time = Date.parse(value);
    return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value.slice(0, 10) ? time : NaN;
}
// Keep the PR join index separate from exported observations.
export function normalize(source, rows) {
    if (!Array.isArray(rows))
        throw new Error("Expected an array");
    const seen = new Map();
    const conflicts = new Set();
    const records = [];
    let skipped = 0, duplicates = 0;
    rows.forEach((r, index) => {
        const pr = source === "prs";
        const id = pr ? r?.number : r?.databaseId;
        const created = instant(r?.createdAt);
        const at = pr ? instant(r?.mergedAt) : created;
        const value = pr ? (at - created) / 3600000 :
            r?.conclusion === "success" ? 100 : r?.conclusion === "failure" ? 0 : NaN;
        if (!Number.isSafeInteger(id) || id <= 0 || !Number.isFinite(at) || !Number.isFinite(value) || value < 0) {
            skipped++;
            return;
        }
        const first = seen.get(id);
        if (first !== undefined) {
            duplicates++;
            if (pr && instant(rows[first - 1].mergedAt) !== at)
                conflicts.add(first);
            return;
        }
        seen.set(id, index + 1);
        records.push({ row: index + 1, at, value });
    });
    return { records, skipped, duplicates, conflicts, prRows: source === "prs" ? seen : new Map() };
}
export function snapshot(source, path) {
    return readArray(source, path, rows => normalize(source, rows));
}
export function planSnapshot(path) {
    return readArray("plans", path, normalizePlans);
}
function readArray(source, path, parse) {
    if (path === undefined)
        return;
    try {
        const stat = lstatSync(path);
        if (!stat.isFile() || stat.size > 16 * 1024 * 1024)
            throw new Error();
        const rows = JSON.parse(readFileSync(path, "utf8"));
        if (!Array.isArray(rows))
            throw new Error();
        return parse(rows);
    }
    catch {
        throw new Error("Expected --" + source + " to name a regular JSON array file up to 16 MiB.");
    }
}
export function delivery(input, start, end, priorEnd = start) {
    return ["prs", "runs"].map(source => {
        const data = input[source];
        const pr = source === "prs";
        function period(from, until) {
            const evidence = (data?.records ?? []).filter(r => r.at >= from && r.at < until);
            const values = evidence.map(r => r.value).sort((a, b) => a - b);
            const n = values.length;
            const value = !n ? null : pr ?
                (values[Math.floor((n - 1) / 2)] + values[Math.floor(n / 2)]) / 2 :
                values.reduce((a, b) => a + b, 0) / n;
            return { value: value === null ? null : Number(value.toFixed(2)), total: n, evidence };
        }
        const current = period(start, end);
        const previous = period(priorEnd - (end - start), priorEnd);
        const delta = current.total >= 5 && previous.total >= 5 ?
            Number((current.value - previous.value).toFixed(2)) : null;
        const action = pr ? "Inspect the longest PRs for waiting time and split independent changes before review." :
            "Inspect failed runs for recurring jobs and reproduce the first failing check locally.";
        return { source, title: pr ? "Median PR cycle time" : "Workflow success", unit: pr ? "h" : "%",
            supplied: !!data, accepted: data?.records.length ?? null, skipped: data?.skipped ?? null,
            duplicates: data?.duplicates ?? null, current, previous, delta,
            action: delta !== null && (pr ? delta > 0 : delta < 0) ? action : null };
    });
}
export function normalizePlans(rows) {
    const index = new Map();
    let invalidId = 0, duplicates = 0;
    rows.forEach((item, i) => {
        const r = item;
        const id = r?.number;
        if (typeof id !== "number" || !Number.isSafeInteger(id) || id <= 0) {
            invalidId++;
            return;
        }
        const approved = instant(r?.approvedAt);
        const revisions = Array.isArray(r?.specRevisions) ?
            [...new Set(r.specRevisions.map(instant))].sort((a, b) => a - b) : null;
        const prior = index.get(id);
        if (!prior) {
            index.set(id, { row: i + 1, approved, revisions, conflict: false });
            return;
        }
        duplicates++;
        if (prior.approved !== approved || JSON.stringify(prior.revisions) !== JSON.stringify(revisions))
            prior.conflict = true;
    });
    return { index, invalidId, duplicates };
}
export function planning(input, start, end, priorEnd = start) {
    const { prs, plans } = input;
    const linked = new Map();
    let unmatched = 0;
    for (const [id, plan] of plans?.index ?? []) {
        const row = prs?.prRows.get(id);
        if (row)
            linked.set(row, plan);
        else
            unmatched++;
    }
    function period(from, until) {
        const evidence = (prs?.records ?? []).filter(r => r.at >= from && r.at < until).map(r => {
            const p = linked.get(r.row);
            const base = { prRow: r.row, planRow: p?.row ?? null };
            const absent = { ...base, hours: null, revised: null };
            if (prs?.conflicts.has(r.row))
                return { ...absent, reason: "Conflicting merge dates" };
            if (!p)
                return { ...absent, reason: plans ? "No matching plan" : "No plan export" };
            if (p.conflict)
                return { ...absent, reason: "Conflicting plan rows" };
            if (!Number.isFinite(p.approved))
                return { ...absent, reason: "Missing or invalid approval" };
            if (p.approved > r.at)
                return { ...absent, reason: "Approval after merge" };
            const hours = (r.at - p.approved) / 3600000;
            if (!p.revisions)
                return { ...absent, hours, reason: "Missing revision history" };
            if (p.revisions.some(t => !Number.isFinite(t)))
                return { ...absent, hours, reason: "Invalid revision timestamp" };
            return { ...base, hours, revised: p.revisions.some(t => t > p.approved && t <= r.at), reason: null };
        });
        const hours = evidence.flatMap(e => e.hours ?? []).sort((a, b) => a - b);
        const known = evidence.filter(e => e.revised !== null);
        const revised = known.filter(e => e.revised).length;
        const n = hours.length;
        const reasons = {};
        for (const e of evidence)
            if (e.reason)
                reasons[e.reason] = (reasons[e.reason] ?? 0) + 1;
        return { merged: prs ? evidence.length : null, approvals: n, histories: known.length,
            medianHours: n ? Number(((hours[Math.floor((n - 1) / 2)] + hours[Math.floor(n / 2)]) / 2).toFixed(2)) : null,
            revised: known.length ? revised : null,
            revisedPercent: known.length ? Number((100 * revised / known.length).toFixed(2)) : null,
            reasons, evidence };
    }
    const previous = period(priorEnd - (end - start), priorEnd), current = period(start, end);
    const guidance = [];
    if (!prs)
        guidance.push("Supply --prs merged.json to establish the merged PR sample.");
    else if (!current.merged)
        guidance.push("Check merge dates against --as-of and --days and inspect skipped PR rows.");
    if (!plans)
        guidance.push("Add --plans plans.json with PR numbers and explicit approvedAt timestamps.");
    else {
        if (unmatched || plans.invalidId)
            guidance.push("Check numeric PR numbers and use exports from the same repository.");
        if (current.merged !== null && current.approvals < current.merged)
            guidance.push("Check missing, conflicting or late approvals against the original records.");
        if (current.histories < current.approvals)
            guidance.push("Supply complete specRevisions arrays only where revision history is known.");
        if (current.revised)
            guidance.push("Review changed specifications for unclear acceptance criteria and intentional scope changes.");
    }
    return { supplied: !!plans, invalidId: plans?.invalidId ?? null, duplicates: plans?.duplicates ?? null,
        unmatched: plans && prs ? unmatched : null, previous, current, guidance,
        hoursDelta: current.approvals >= 5 && previous.approvals >= 5 ?
            Number((current.medianHours - previous.medianHours).toFixed(2)) : null,
        revisedDelta: current.histories >= 5 && previous.histories >= 5 ?
            Number((current.revisedPercent - previous.revisedPercent).toFixed(2)) : null };
}

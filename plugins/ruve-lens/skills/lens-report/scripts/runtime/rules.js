const edit = (e) => e.kind === "edit" && e.ok === true;
const failure = (e) => e.ok === false;
const check = (e) => e.kind === "check";
const failedCheck = (e) => check(e) && failure(e);
function aroundEdit(events, side, predicate) {
    const index = side === "before" ? events.findIndex(edit) : events.findLastIndex(edit);
    if (index < 0)
        return;
    const range = side === "before" ? events.slice(0, index) : events.slice(index + 1);
    const match = range.find(predicate);
    return { hit: !!match, anchors: match ? [events[index], match] : [events[index]] };
}
// All explanations are literal, reviewed text paired with a predicate.
// Absence of an eligible denominator is distinct from an observed zero.
export const rules = [
    {
        id: "verification", title: "Verification after edits", group: "Verification",
        classification: "Derived", direction: "higher",
        eligible: "sessions with a confirmed edit",
        matched: "recorded a verification command after the final edit",
        condition: "A recognized test, build, lint or type check started after the final confirmed edit.",
        limitation: "Checks run outside the session, in compound commands or through custom scripts can be missed.",
        action: "Ask the agent to run a relevant check after its last edit and report the result.",
        evaluate: e => aroundEdit(e, "after", check)
    },
    {
        id: "planning", title: "Planning before edits", group: "Planning",
        classification: "Derived", direction: "higher",
        eligible: "sessions with a confirmed edit",
        matched: "recorded a plan or task list before editing",
        condition: "A plan mode or task list event preceded the first confirmed edit.",
        limitation: "Planning in conversation or elsewhere is invisible. Small changes may need no formal plan.",
        action: "For multi-step work, start in plan mode and break the change into independently verifiable steps.",
        evaluate: e => aroundEdit(e, "before", x => x.kind === "plan")
    },
    {
        id: "context", title: "Exploration before edits", group: "Context",
        classification: "Derived", direction: "higher",
        eligible: "sessions with a confirmed edit",
        matched: "recorded a successful read or search before editing",
        condition: "A successful file read or search preceded the first confirmed edit.",
        limitation: "This does not measure relevance or capture context supplied by an editor.",
        action: "Before editing, ask the agent to inspect the affected code and a neighboring test.",
        evaluate: e => aroundEdit(e, "before", x => x.kind === "read" && x.ok === true)
    },
    {
        id: "review", title: "Review after edits", group: "Review",
        classification: "Derived", direction: "higher",
        eligible: "sessions with a confirmed edit",
        matched: "recorded git diff or git show after the final edit",
        condition: "A git diff or git show command followed the final confirmed edit.",
        limitation: "Viewing a diff does not demonstrate that the change was reviewed thoroughly. Editor reviews are invisible.",
        action: "Inspect git diff before finishing and check the result against the original requirements.",
        evaluate: e => aroundEdit(e, "after", x => x.kind === "review")
    },
    {
        id: "criteria", title: "Completion criteria", group: "Task specification",
        classification: "Inferred", direction: "context",
        eligible: "editing sessions with a request before the first edit",
        matched: "contained a completion keyword",
        condition: "An early request contained an English completion cue such as “must”, “verify” or “done when”.",
        limitation: "A keyword cannot establish whether a task was well specified. This experimental signal is descriptive only.",
        action: "Try adding one observable completion condition to the initial request.",
        evaluate(e) {
            const index = e.findIndex(edit);
            if (index < 0)
                return;
            const requests = e.slice(0, index).filter(x => x.kind === "request");
            if (!requests.length)
                return;
            const cue = requests.find(x => x.criteria);
            return { hit: !!cue, anchors: [cue ?? requests[0]] };
        }
    },
    {
        id: "steering", title: "Steering after errors", group: "Steering",
        classification: "Inferred", direction: "context",
        eligible: "sessions with a failed tool call",
        matched: "contained a later direction keyword",
        condition: "A later user request contained an English direction cue such as “instead”, “stop” or “try”.",
        limitation: "The request may be unrelated. Independent recovery can also be appropriate.",
        action: "When a failure repeats, specify a constraint or ask the agent to test a different hypothesis.",
        evaluate(e) {
            const failed = e.find(failure);
            if (!failed)
                return;
            const cue = e.find(x => x.line > failed.resultLine && x.steering);
            return { hit: !!cue, anchors: cue ? [failed, cue] : [failed] };
        }
    },
    {
        id: "retries", title: "Repeated failures", group: "Friction",
        classification: "Derived", direction: "lower",
        eligible: "sessions with at least two completed tool calls",
        matched: "recorded consecutive failures of the same operation",
        condition: "Consecutive tool calls failed with the same tool name, command and target path.",
        limitation: "A retry can be intentional. The tool arguments may differ in other ways.",
        action: "After a failure, inspect the error and change one assumption before retrying the same operation.",
        evaluate(e) {
            const calls = e.filter(x => x.operation && x.ok !== undefined);
            if (calls.length < 2)
                return;
            const i = calls.findIndex((x, i) => i > 0 && failure(x) && failure(calls[i - 1]) &&
                calls[i - 1].resultLine < x.line && x.operation === calls[i - 1].operation);
            return { hit: i !== -1, anchors: i < 0 ? calls.slice(0, 2) : [calls[i - 1], calls[i]] };
        }
    },
    {
        id: "recovery", title: "Recovery after a failed check", group: "Outcomes",
        classification: "Derived", direction: "higher",
        eligible: "sessions with a failed verification command",
        matched: "recorded a successful rerun of the same command",
        condition: "The same verification command succeeded after a recorded failure.",
        limitation: "A successful rerun does not establish the cause of the earlier failure.",
        action: "Rerun the failing command after the fix so the session records the outcome.",
        evaluate(e) {
            const failures = new Map();
            for (const x of e) {
                if (!check(x) || !x.operation)
                    continue;
                if (failure(x))
                    failures.set(x.operation, x);
                const prior = failures.get(x.operation);
                if (prior && x.ok && prior.resultLine < x.line)
                    return { hit: true, anchors: [prior, x] };
            }
            const first = e.find(failedCheck);
            if (first)
                return { hit: false, anchors: [first] };
        }
    },
    {
        id: "outcome", title: "Last check passed", group: "Outcomes",
        classification: "Observed", direction: "higher",
        eligible: "editing sessions with a known final check outcome after edits",
        matched: "ended verification with a successful check",
        condition: "The last recognized verification after editing returned a successful result.",
        limitation: "One successful check cannot establish correctness or release readiness.",
        action: "Resolve the final failing check or record why it remains unresolved.",
        evaluate(e) {
            const i = e.findLastIndex(edit);
            if (i < 0)
                return;
            const last = e.slice(i + 1).findLast(check);
            if (last?.ok !== undefined)
                return { hit: last.ok, anchors: [e[i], last] };
        }
    },
    {
        id: "rework", title: "Revisiting a file after failure", group: "Friction",
        classification: "Inferred", direction: "context",
        eligible: "editing sessions with a tracked file and a failed check",
        matched: "recorded an edit to the same file after a failure",
        condition: "The same file was edited both before and after a failed check.",
        limitation: "This sequence may be normal test-driven development. It cannot measure wasted effort.",
        action: "For repeated cycles, narrow the failing case and rerun a focused test between edits.",
        evaluate(e) {
            const files = new Map();
            let failed;
            for (const x of e) {
                if (failedCheck(x))
                    failed = x;
                if (!edit(x) || !x.file)
                    continue;
                const prior = files.get(x.file);
                if (prior && failed && prior.line < failed.line && failed.resultLine < x.line)
                    return { hit: true, anchors: [prior, failed, x] };
                if (!prior)
                    files.set(x.file, x);
            }
            if (failed && files.size)
                return { hit: false, anchors: [failed] };
        }
    },
    {
        id: "compaction", title: "Context compaction", group: "Resources",
        classification: "Observed", direction: "context",
        eligible: "sessions with recorded events",
        matched: "recorded a context compaction",
        condition: "At least one explicit context compaction event was recorded.",
        limitation: "Agents vary in what they persist. Compaction can be automatic or intentional.",
        action: "At a task boundary, summarize decisions and start the next independent task in a fresh session.",
        evaluate(e) {
            const marker = e.find(x => x.kind === "compaction");
            return { hit: !!marker, anchors: [marker ?? e[0]] };
        }
    },
    {
        id: "precommit", title: "Passing check before commit", group: "Verification",
        classification: "Derived", direction: "context",
        eligible: "sessions with a confirmed edit followed by a successful git commit command",
        matched: "recorded a passing final check between the last edit and last commit command",
        condition: "The last check started after the edit result and returned success before the commit started.",
        limitation: "External hooks and manual checks are invisible. A command result cannot prove which files were committed.",
        action: "Run the relevant tests on the final changes and wait for a passing result before committing.",
        evaluate(events) {
            const commit = events.findLast(x => x.kind === "commit" && x.ok === true);
            if (!commit)
                return;
            const change = events.findLast(x => edit(x) && x.line < commit.line);
            if (!change || (change.resultLine ?? change.line) >= commit.line)
                return;
            const last = events.findLast(x => check(x) && x.line > (change.resultLine ?? change.line) && x.line < commit.line);
            if (last && (last.ok === undefined || !last.resultLine || last.resultLine >= commit.line))
                return;
            return { hit: last?.ok === true, anchors: last ? [change, last, commit] : [change, commit] };
        }
    }
];

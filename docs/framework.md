# Ruve Lens Framework 0.3.0

## Deterministic contract

All open-source analysis, selection of findings, explanations and coaching must use explicit, inspectable rules. No probabilistic classification, semantic model, remote analysis, local model, provider adapter, agent invocation or model fallback is permitted. Session adapters only parse files. The rule registry is compiled into the tool. Logs, settings and repository scripts never supply executable behavior.

Given the same log snapshot, project metadata, framework implementation, analysis options and UTC reference date, the assessment and report must repeat byte for byte. The CLI supplies today's UTC date when omitted. Pin it with `--as-of YYYY-MM-DD`. Report destination paths are outside the assessment.

The product intent cites Anthropic's AI-native SDLC playbook as inspiration for planning, context, verification and feedback. The predicates and thresholds below are Ruve Lens design choices. They have not been validated against a specific edition or established as predictors of delivery outcomes.

## Inputs and privacy

The default sources are Claude Code project JSONL logs under `~/.claude/projects` and Copilot CLI session directories under `~/.copilot/session-state`. The base paths respect `CLAUDE_CONFIG_DIR` and `COPILOT_HOME`. Directory discovery enumerates store entries and reads enough records to check working directory metadata. Logs without it cannot be attributed and are skipped. Only sessions starting in the current Git project or its subdirectories are included. Outside a checkout, the current directory is the boundary. Nested repositories are separate.

Claude messages pair tool calls to results by ID and use parent links to follow the final branch when the chain is complete. Sidechain and nested agent records are ignored. Copilot uses session metadata, messages, tool starts and completions. Duplicate event IDs are skipped and duplicate sessions keep the longer normalized event stream, using sorted file order to break ties. Unknown record types are skipped. Malformed JSON, unusable event timestamps and unmatched tool events can mark a session partial. Such sessions are excluded from practice rates but shown in resource coverage. Unrecorded activity cannot be recovered.

The project snapshot checks only known instruction filenames, skill directories, common test configuration, a package test script, CI configuration and Git HEAD log presence. It never runs commands from a project. Presence does not establish use or quality. Historical assessment windows use the current snapshot for this separate section.

The CLI reads local logs as untrusted data. It retains normalized events in memory, then exports project basename, known configuration labels, pseudonymous session references, dates, line numbers, event categories, counts and rule text. No raw prompts, paths to logs, code, tool output or shell commands from transcripts are embedded. The explicit evidence lookup command prints a local path. Pseudonymous reports can still contain sensitive metadata. Keep them private.

## Indicator catalog

A confirmed edit is a recognized edit tool call with a successful result. Before and after refer to recorded call order. The full tool allowlist and case-insensitive English cue expressions are in `src/adapters.ts`. Recognition covers common single commands in JavaScript, Python, Go, Rust and JVM projects. Compound shell commands and custom wrappers are intentionally omitted. A recorded command can fail and still count as a verification attempt.

| ID | Eligible sessions | Match | Evidence |
| --- | --- | --- | --- |
| verification | Confirmed edit | Recognized verification command after last edit | Derived |
| planning | Confirmed edit | Plan mode or task list before first edit | Derived |
| context | Confirmed edit | Successful read or search before first edit | Derived |
| review | Confirmed edit | Git diff or show after last edit | Derived |
| criteria | Request before first confirmed edit | English completion cue in an early request | Inferred |
| steering | Failed tool | Later request contains an English direction cue | Inferred |
| retries | At least two calls with outcomes | Adjacent failed calls share tool, command and path, with the first result before the retry | Derived |
| recovery | Failed check | Same command subsequently succeeds | Derived |
| outcome | Known result for final post-edit check | That check succeeded | Observed |
| rework | Tracked edit and failed check | Same file edited before and after failure | Inferred |
| compaction | Recorded activity | Explicit compaction event | Observed |
| precommit | Confirmed edit before last successful git commit command | Last intervening check finished successfully before commit | Derived, descriptive |

Observed means a recorded event or result. Derived means a deterministic relationship between events. Inferred means a literal heuristic with uncertain interpretation. Inferred measures and compaction are descriptive only. They never select actions or strengths. A match cannot establish intent, task quality, time saved, or causation.

## Calculations

- Use the last normalized activity to assign a complete session to a UTC window. The end day is inclusive. Compare the preceding equal window and show seven-day buckets anchored to the start day. The final bucket can be shorter.
- Match rate is the number of matching sessions divided by eligible sessions, rounded to the nearest whole percent. Zero eligible sessions gives an unavailable rate. With fewer than five, show counts only as observations. Compare rounded rates in percentage points only when both windows have at least five eligible sessions.
- Higher match rates are favorable for directional rules except retries, where fewer matches are favorable. At least 80% favorable sessions gives a strength. Below 80% gives an opportunity. Show the first three strengths by favorable count and opportunities by unfavorable count. Break ties in catalog order. These are uncalibrated defaults for personal reflection.
- Evidence anchors identify an event pair or a representative eligible event. A missing match refers to the examined session, never to proof that a practice was absent elsewhere.
- Token totals sum available recorded values per agent and field. Use the last value per message ID for repeated snapshots. Copilot shutdown totals take precedence when present. Reporting counts show field availability, not complete accounting. Missing values remain unavailable.
- Elapsed time spans the first and last normalized activity. Active time sums successive positive gaps of at most five minutes. Both are estimates from logs. Never equate these estimates to labor or wasted effort.

## Validation status

Synthetic fixtures exercise both adapters and all rules. Persisted formats vary by client version. Real-session accuracy, cross-version support and usability remain unvalidated. Before calling the rules calibrated, compare manual labels from at least 30 consented, sanitized sessions per agent with the results, aiming for 90% precision on verification and retries. Document false positives by agent version. Keep private data out of the repository.

## Framework 0.2 changes

The [AI-native SDLC playbook](https://claude.com/resources/articles/the-ai-native-sdlc-playbook) informs the separation of leading practices from lagging results. Expand a practice to compare like agents across windows. A shift in source mix can change pooled rates. Outcomes and friction are lagging session signals, compaction provides context, and the remaining practices are leading signals. These labels imply no causal relationship.

The descriptive precommit rule recognizes a simple git commit invocation in either adapter, excluding explicit dry runs and help. The last successful command anchors the observation. Require a completed edit before it and inspect the last check started between the edit result and commit. No check is a nonmatch. An unresolved or overlapping final check is ineligible. Only line references and event kinds leave the adapter for this rule. Shell aliases, hooks and edits outside the session are invisible. A missing tool result or unusable status marks a session partial. An omitted Claude is_error follows the default success convention.

### Repository snapshots

Use the field sets in the README from [gh pr list](https://cli.github.com/manual/gh_pr_list) and [gh run list](https://cli.github.com/manual/gh_run_list). Supply one regular UTF-8 JSON array per source up to 16 MiB. The first usable occurrence of each positive numeric PR number or run databaseId wins. Invalid rows and excluded conclusions count as skipped. Counts cover the full export. Missing sources have null coverage. A supplied empty array has zero accepted rows. Neither produces a rate.

- PR duration spans createdAt through mergedAt in hours, including draft and waiting time. Exclude negative durations. Group by merge date and take the median, averaging the middle two values for even counts.
- Workflow success is the percentage of runs with success among success and failure conclusions, grouped by creation date. Other conclusions and pending runs are excluded. A run is a workflow, potentially unrelated to testing. Reruns can change the snapshot.
- Dates use UTC ISO timestamps ending in Z. Evidence includes one-based array positions, epoch milliseconds and numeric measurements (100 or 0 for workflow success). Keep the original snapshots to locate those rows. Extra fields, identifiers and paths are omitted.
- Compare rounded values at two decimal places with at least five eligible rows per window. Longer median cycles or lower success rates trigger investigation suggestions. These never affect personal priorities. Limited exports, incomplete recent runs and differences in workflow mix can bias comparisons. Lens cannot verify repository identity, exhaustive coverage or links between agent activity and delivery.

## Framework 0.3 changes

The optional local `--plans` snapshot follows the same file and UTC timestamp rules as PR exports. Use one repository per pair of files. Lens trusts the caller to verify repository identity. It joins only exact positive safe integer PR numbers. It does not link sessions, inspect text, infer approvals, identify authors or attribute outcomes to an agent. Unmatched numbers and duplicate plan rows count across all dates. Evidence uses one-based array positions, never original identifiers.

For each accepted PR in its merge window, measure hours from explicit approval through merge, including waiting time. Approval can precede PR creation. Approval after merge or an invalid approval removes both measures. Duplicate PR rows with conflicting usable merge dates are excluded from plan metrics even though the original PR cycle summary retains the first valid row. Equivalent plan rows collapse after sorting and deduplicating revision instants. Disagreeing approval times or revision histories exclude that PR from both measures. Missing or non-array history is unknown. A malformed revision timestamp invalidates history alone.

The first measure is median approval-to-merge hours. The second is the percentage of PRs with known approvals and complete revision arrays containing at least one timestamp strictly after approval and at or before merge. Repeated timestamps count once. Empty arrays and histories wholly outside the interval are observed negatives. This is a proxy for specification rework. It cannot distinguish scope changes, clarifications and corrections. Missing data may bias either sample. Each delta independently requires five eligible observations per period and compares values rounded to two decimals. Both measures are descriptive and excluded from strengths and priorities.

## Local history compatibility

[Claude Code session storage](https://code.claude.com/docs/en/how-claude-code-works) documents plaintext JSONL under the projects directory. [GitHub Copilot CLI configuration](https://docs.github.com/en/copilot/reference/copilot-cli-reference/cli-config-dir-reference) documents session-state directories and events.jsonl. Lens reads those layouts and accepts an optional leading UTF-8 BOM. Individual event fields remain experimental. Claude records need a working directory (cwd), Copilot needs data.context.cwd, and both need timezone-qualified timestamps. No VS Code chat, remote history, workspace YAML or database fallback is attempted.

Doctor counts files before deduplication, distinguishes missing working directories from other projects and unsupported activity, and lists per-agent ranges after deduplication using final normalized event dates. Missing directories and unsupported activity are subsets of unrecognized files. Date selection never consults filesystem modification times or unrelated project activity.

## Explicit comparison window

With `--baseline YYYY-MM-DD`, the previous window ends on that UTC day, inclusively, and has the same length as the current window. Overlaps and invalid dates fail. Gap days are excluded from period measures, including PRs, plans and runs. Discovery and export coverage continue to span all dates. Without the flag, the preceding contiguous window and default assessment JSON remain unchanged.

A custom baseline adds previous rule anchors (baselineEvidence) and comparison data with previous session resources, partial counts and token statistics. Each agent and field is separate. Compute medians over complete sessions reporting that field, keeping real zeros and averaging the middle two values for even samples. Require at least five reporting sessions on each side for an absolute difference. A positive difference points to the largest current reporting session for inspection, breaking ties by opaque ID. Larger values do not establish waste. Sparse telemetry, retention, changes in task mix and different client versions can all affect results.

## Snapshot selection

The offline first view uses native radio controls. Select a practice with a tap or the arrow keys, then follow its evidence link to the current session rows. The previous period is the immediately preceding equal-length window unless an explicit baseline is shown. Prior log rows are included with an explicit baseline.

Only directional indicators with at least five current eligible sessions qualify. A paired chart additionally needs at least five prior eligible sessions and equal proportions of eligible sessions for each agent across windows, checked by integer cross multiplication. This controls source mix only. Task mix, instrumentation and underlying work may still change. The HTML withholds pooled change and trend labels when the mix differs. Raw JSON measures and per-agent details remain available.

Choose the largest absolute comparable change, then existing priorities, then other comparable changes and eligible practices. Remove duplicates and keep three, breaking change ties in registry order. The action belongs to the selected practice. Each strip shows matches over eligible sessions, grouped by outcome rather than chronology. Through 32 observations each block represents a session. Larger samples use a proportional bar. A zero has a denominator. Sparse or unavailable data receives a recovery step instead of a chart.

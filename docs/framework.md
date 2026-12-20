# Ruve Lens Framework 0.1.0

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

# Ruve Lens

A private retrospective for engineers who use Claude Code or GitHub Copilot CLI. Run it from a project to see which practices appear in your local sessions, what changed over time and what to try next.

**Ruve Lens is deterministic and contains no AI.** The open-source product uses no models, AI SDKs, embeddings, inference services, optional providers or generated advice. It reads existing records as data. Every explanation uses a versioned predicate, counts and fixed text you can inspect. No account, telemetry, background process or runtime package dependency is required.

## Start in your project

After installing the alpha, run **`ruve-lens`** from your checkout. It opens a private report using local Claude Code and Copilot CLI history. No PR, plan or workflow exports are needed.

If the last 30 days are empty, run `ruve-lens --latest` to end the window at the latest matching activity, including partial sessions. With no matching history it keeps today's date and explains the gap. Use `ruve-lens doctor` for a read-only JSON preview of discovered files, exclusion reasons and per-agent UTC date ranges. Add `--agent claude-code` or `--agent copilot-cli` to scope both discovery and the date. Pin `--as-of` for reproducibility.

## Run the alpha

Use Node.js 22 or newer. From this checkout, install the development tools and build once.

```sh
npm ci --ignore-scripts
npm run build
node dist/cli.js demo
```

The demo uses synthetic logs. To analyze a project, run the built CLI from that project's directory.

```sh
node /path/to/ruve-lens/dist/cli.js analyze
```

For local installation, run `npm pack` in this checkout and install the resulting archive with `npm install -g ./ruve-lens-0.1.0-alpha.1.tgz`. The installed command is `ruve-lens`. The alpha is unpublished. Building from source can require access to npm. The installed analyzer works offline.

| Command | Purpose |
| --- | --- |
| `ruve-lens` | Open a self-contained HTML report for the last 30 UTC days |
| `ruve-lens --no-open --output review.html` | Save a private report to a new file |
| `ruve-lens --as-of 2026-04-30 --days 14 --format json` | Print a reproducible assessment for the 14 days ending April 30 |
| `ruve-lens --agent copilot-cli` | Filter to Copilot CLI. Use `claude-code` for Claude Code |
| `ruve-lens --source ./logs` | Read a JSONL file or a directory up to two levels deep, still scoped to this project |
| `ruve-lens doctor` | Check log discovery, coverage and project metadata |
| `ruve-lens explain` | List indicators |
| `ruve-lens explain verification` | Read a rule, its limitation and its recommendation |
| `ruve-lens evidence <session-id>` | Print the quoted original log path locally. Reuse the original source option if applicable |

Reports default to a new private directory under the OS user data folder in `ruve-lens/reports`. The CLI prints the path. Delete the directory to remove a report. There is no session database.

## Interpretation

Suppose a successful edit is followed by a test command in 8 of 12 eligible sessions. The verification rule reports the observed rate, shows event references and suggests a post-edit check. A test outside the recorded session is invisible. The rule cannot determine why evidence is missing.

[Framework 0.3](docs/framework.md) specifies all indicators, evidence types, thresholds, source limitations and privacy boundaries. No combined score, peer comparison, employee ranking or claim of productivity saved is produced.

## Contribute

Run `npm test` to compile and run the suite. Add reviewed rules in `src/rules.ts`, update the framework version for semantic changes and include positive, negative, incomplete and missing-data tests. Keep examples synthetic. Never commit real logs or personal reports.

The deterministic-only requirement applies to every contribution, including features disabled by default. CI checks the dependency and import boundaries, report content and repeatability. Reviewers must also inspect new code and data files. Static checks alone cannot establish the properties of arbitrary future code.

Apache License 2.0. See [LICENSE](LICENSE).

## Compare delivery outcomes

Open the demo and expand **Passing check before commit** to see agent-specific counts and source lines. **Repository outcomes** shows synthetic PR and workflow comparisons. For a real report, supply either or both local files from the same project. Lens never invokes GitHub or Git.

Optional preparation with an authenticated GitHub CLI contacts GitHub. Use new filenames in a private directory outside the checkout. Increase the limit if the sample does not span both windows.

```sh
gh pr list --state merged --limit 500 --json number,createdAt,mergedAt > ../prs.json
gh run list --limit 500 --json databaseId,createdAt,conclusion > ../runs.json
node dist/cli.js analyze --days 30 --prs ../prs.json --runs ../runs.json --no-open
```

Already have snapshots? Skip the first two commands. Pin the final UTC date with `--as-of YYYY-MM-DD` and use `--format json` for machine-readable evidence. The installed command works from any project. Repository samples are independent of the agent filter. Confirm source and date coverage yourself before drawing conclusions.

## Link approved plans to merged PRs

Use a private, single-repository JSON array alongside the merged PR export. Each plan needs the same numeric PR number as its PR row. Only use recorded approvals. Omit revision history when unknown. An empty array asserts a complete history with no revisions.

```json
[
  {"number":42,"approvedAt":"2026-04-18T10:00:00Z","specRevisions":["2026-04-19T13:00:00Z"]},
  {"number":43,"approvedAt":"2026-04-19T11:00:00Z","specRevisions":[]},
  {"number":44,"approvedAt":"2026-04-20T09:00:00Z"}
]
```

```sh
node dist/cli.js doctor --prs ../prs.json --plans ../plans.json --as-of 2026-04-30
node dist/cli.js analyze --prs ../prs.json --plans ../plans.json --as-of 2026-04-30 --no-open
```

Start with `doctor` for a JSON coverage check. It reports missing inputs, skipped rows, unmatched numbers and fixes without exporting transcripts or report evidence. Adjust the date for your data. In the report, expand **Inspect linked export rows** to trace missing evidence to the original array positions. See [the framework](docs/framework.md) for definitions and limitations.

See [Report theme](docs/brand.md) for Ruve asset provenance, offline typography and accessibility checks.

## Compare with a specific earlier run

Keep the end date and window length from your first report. To compare 14 days ending April 30 with 14 days ending February 28, run:

```sh
ruve-lens --days 14 --as-of 2026-04-30 --baseline 2026-02-28
```

Use `--latest` in place of `--as-of` to follow the latest matching local session. Open **Trends** for per-agent input and output medians and **Evidence** for both periods’ source lines. Keep the project, agent and source filters consistent. Lens recalculates both windows from today's local files. It cannot recreate expired sessions or prove a workflow change caused an outcome.

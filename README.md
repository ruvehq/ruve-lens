# Ruve Lens

A private retrospective for engineers who use Claude Code or GitHub Copilot CLI. Run it from a project to see which practices appear in your local sessions, what changed over time and what to try next.

**Ruve Lens is deterministic and contains no AI.** The open-source product uses no models, AI SDKs, embeddings, inference services, optional providers or generated advice. It reads existing records as data. Every explanation uses a versioned predicate, counts and fixed text you can inspect. No account, telemetry, background process or runtime package dependency is required.

Use [the bundled plugin](#agent-commands) for Copilot CLI or Claude Code. The standalone npm installation is optional.

## Install with npm

Node.js 22+ is required. **The registry alpha is pending.** With the verified prebuilt archive in your downloads directory, run this there once.

```sh
npm install -g ./ruvehq-ruve-lens-0.1.0-alpha.1.tgz
ruve-lens demo
```

Then run **`ruve-lens`** in your project. It opens a private local report using Claude Code and Copilot CLI history. No build, account or exports are required. Remove the CLI with `npm uninstall -g @ruvehq/ruve-lens`.

To try the synthetic demo without installing globally, use `npx --offline --package=./ruvehq-ruve-lens-0.1.0-alpha.1.tgz -- ruve-lens demo` in an empty directory with the archive. Once Ruve confirms ownership and releases the alpha on npm, the intended shortcuts are `npx @ruvehq/ruve-lens@alpha` or `npm install -g @ruvehq/ruve-lens@alpha`. **Do not use the registry commands until a verified release is announced.**

## Agent commands

The plugin includes Lens. You only need Node.js 22+ (`node --version`). The skill runs its own copy in quiet mode from your current project. That opens the report locally and suppresses paths and findings in shell output. There are no hooks, background jobs, downloads on invocation, or MCP servers. The host assistant handles the slash command and may process its invocation and shell status under its own policies. Use the standalone CLI for a fully model-free workflow.

**Claude Code** (2.1.275+). In Claude Code, use `/plugin install ruve-lens --marketplace ruvehq/ruve-lens`, then `/reload-plugins`. Run **`/ruve-lens:lens-report`** when you want a report.

**GitHub Copilot CLI** (terminal client). In your shell run

```sh
copilot plugin marketplace add ruvehq/ruve-lens
copilot plugin install ruve-lens@ruvehq
```

Already installed? Run `copilot plugin update ruve-lens@ruvehq` in your terminal. Check `copilot plugin list` for 0.1.0-alpha.7 or later.

In Copilot CLI in your project invoke **`/lens-report`**. Use `/skills list` to check discovery. This does not install a VS Code extension.

Both installations use this repository as the marketplace. Review it before adding it. There is no public directory listing. To remove the plugin, run `claude plugin uninstall ruve-lens@ruvehq` or `copilot plugin uninstall ruve-lens@ruvehq`. If the browser does not open on Windows, open the newest report folder under `%LOCALAPPDATA%\ruve-lens\reports` in Explorer and double-click `index.html`.

## Find your sessions

If the last 30 days are empty, run `ruve-lens --latest` to end the window at the latest matching activity, including partial sessions. With no matching history it keeps today's date and explains the gap. Use `ruve-lens doctor` for a read-only JSON preview of discovered files, exclusion reasons and per-agent UTC date ranges. Add `--agent claude-code` or `--agent copilot-cli` to scope both discovery and the date. Pin `--as-of` for reproducibility.

## Commands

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

From a source checkout, run `npm ci --ignore-scripts`, then `npm pack` to build the archive. See the [distribution checklist](https://github.com/ruvehq/ruve-lens/blob/main/docs/distribution.md). Run `npm test` to compile and run the suite. Add reviewed rules in `src/rules.ts`, update the framework version for semantic changes and include positive, negative, incomplete and missing-data tests. Keep examples synthetic. Never commit real logs or personal reports.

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

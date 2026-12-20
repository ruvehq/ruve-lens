#!/usr/bin/env node
import { snapshot } from "./delivery.js"
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs"
import { homedir } from "node:os"
import { join, resolve } from "node:path"
import { parseArgs } from "node:util"
import { assess, date } from "./assessment.js"
import { demo } from "./demo.js"
import { discover, projectRoot } from "./discovery.js"
import { openReport } from "./open.js"
import { html } from "./report.js"
import { rules } from "./rules.js"
import { agents, framework, type Agent } from "./types.js"

const help = `Ruve Lens · deterministic local practice reports
  ruve-lens [analyze] [--days 30] [--as-of YYYY-MM-DD] [--agent claude-code|copilot-cli]
                      [--source <file-or-directory>] [--format html|json] [--output <new-file>] [--no-open]
                      [--prs merged.json] [--runs runs.json]
  ruve-lens demo      Run a synthetic example
  ruve-lens doctor    Check source and project coverage
  ruve-lens explain [indicator]
  ruve-lens evidence <session-id> [--source <file-or-directory>]
JSON defaults to stdout. Dates use UTC. Reports never overwrite existing files.`

function reports() {
  const home = homedir()
  const base = process.platform === "win32" ? process.env.LOCALAPPDATA || join(home, "AppData", "Local")
    : process.platform === "darwin" ? join(home, "Library", "Application Support")
    : process.env.XDG_DATA_HOME || join(home, ".local", "share")
  const dir = join(base, "ruve-lens", "reports")
  mkdirSync(dir, {recursive: true, mode: 0o700})
  return mkdtempSync(join(dir, "report-"))
}

async function main() {
  const {positionals, values} = parseArgs({allowPositionals:true, options: {
    prs:{type:"string"}, runs:{type:"string"},
    days:{type:"string"}, "as-of":{type:"string"}, agent:{type:"string"}, source:{type:"string"},
    format:{type:"string", default:"html"}, output:{type:"string"}, "no-open":{type:"boolean"},
    help:{type:"boolean", short:"h"}
  }})
  const [command = "analyze", id] = positionals
  if (values.help) return console.log(help)
  if (!["analyze","doctor","evidence","explain","demo"].includes(command) ||
      positionals.length > (["explain","evidence"].includes(command) ? 2 : 1)) throw new Error(help)
  if (command === "explain") {
    const rule = rules.find(r => r.id === id)
    if (id && !rule) throw new Error("Unknown indicator. Run ruve-lens explain to list indicators.")
    if (!rule) return console.log(rules.map(r => r.id + "  " + r.title).join("\n"))
    return console.log([rule.title + " · " + rule.classification + " · v" + framework, "Eligible " + rule.eligible + ".",
      rule.condition, rule.limitation, rule.action, "Direction " + rule.direction + ".",
      "Directional rules use an 80% favorable threshold with at least five eligible sessions."].join("\n"))
  }
  const days = Number(values.days ?? 30)
  const asOf = values["as-of"] ?? (command === "demo" ? "2026-04-30" : date(Date.now()))
  const agent = values.agent as Agent | undefined
  if (agent !== undefined && !agents.includes(agent)) throw new Error("Expected --agent claude-code or copilot-cli.")
  if (!["html","json"].includes(values.format)) throw new Error("Expected --format html or json.")
  if (values.source === "" || values.output === "") throw new Error("Expected a nonempty path.")
  if (values.output && values.format === "html" && !/\.html?$/i.test(values.output)) throw new Error("HTML output must end with .html or .htm.")
  if (command === "demo" && values.source) throw new Error("Demo uses synthetic data only.")
  if (command !== "analyze" && (values.prs !== undefined || values.runs !== undefined)) throw new Error("Use --prs and --runs with analyze only.")
  const input = command === "demo" ? demo(days, asOf, agent) :
    await discover({root:projectRoot(process.cwd()), source:values.source, agent})
  if (command === "doctor") {
    const {coverage,artifacts} = input
    console.log(JSON.stringify({framework,coverage,artifacts},null,2))
    if (!coverage.matched) console.log("No matching sessions. Check the current project, log permissions, working directory metadata and --source.")
    return
  }
  if (command === "evidence" && "locations" in input) {
    const path = id && input.locations.get(id)
    if (!path) throw new Error("No matching session ID. Use the original project and source.")
    return console.log(JSON.stringify(path))
  }
  const delivery = "delivery" in input ? input.delivery : {prs:snapshot("prs",values.prs), runs:snapshot("runs",values.runs)}
  const result = assess({...input, days, asOf, delivery})
  const json = values.format === "json"
  const content = json ? JSON.stringify(result, null, 2) : html(result, command === "demo")
  if (json && !values.output) return console.log(content)
  const path = values.output ? resolve(values.output) : join(reports(), "index.html")
  writeFileSync(path, content + "\n", { flag:"wx", mode:0o600 })
  console.log("Ruve Lens · " + result.coverage.current + " sessions · " + result.strengths.length +
    " strengths · " + result.priorities.length + " next steps\n" + path)
  if (!json && !values["no-open"]) openReport(path)
}

main().catch(error => {
  console.error(error instanceof Error ? error.message : "Unable to read session data.")
  process.exitCode = 1
})

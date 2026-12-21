import { mark } from "./theme-generated.js"
import type { Assessment } from "./assessment.js"
import { style } from "./style.js"

type Indicator = Assessment["indicators"][number]
const labels = { "claude-code": "Claude Code", "copilot-cli": "Copilot CLI" }
function escape(text: string) {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;")
}
function pct(n: number | null) { return n === null ? "—" : n + "%" }
function fmt(n: number | null) { return n === null ? "—" : n.toString().replace(/\B(?=(\d{3})+(?!\d))/g,",") }
function when(s: string) {
  const [year, month, day] = s.split("-")
  return ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][+month-1] + " " + Number(day) + ", " + year
}
function delta(i: Indicator) {
  return i.delta === null ? "—" : (i.delta > 0 ? "+" : "") + i.delta + " pp"
}
function indicator(i: Indicator) {
  const c = i.current
  const events = [i.evidence, i.baselineEvidence ?? []].map((rows,index)=>rows.map(m => {
    const first = m.events[0]
    return `<tr><td>${i.baselineEvidence ? (index ? "Baseline · " : "Current · ") : ""}${first.at.slice(0,10)}</td><td>${labels[first.agent]}</td>
      <td><code>${first.session}</code></td><td>${m.hit ? "Matched" : "No match"}</td><td>${m.events.map(e =>
        e.kind + " L" + e.line + (e.resultLine ? "–" + e.resultLine : "")).join(" → ")}</td></tr>`
  }).join("")).join("")
  return `<details class="rule ${i.status}" id="${i.id}"><summary>
    <span class="name"><i></i>${i.title}</span><span class="tag">${i.classification}</span>
    <span class="bar"><b style="width:${c.rate ?? 0}%"></b></span>
    <strong>${pct(c.rate)}</strong><span class="fraction">${c.hits} / ${c.total}</span>
    <span class="change ${i.trend}">${delta(i)}</span></summary>
    <div class="inside" id="detail-${i.id}" tabindex="-1"><small>${i.stage} · ${i.group} · ${i.classification} · ${i.status} · ${i.id}</small>
    <h3>${i.summary}</h3><p>The rule covers ${i.eligible}. ${i.condition} ${i.limitation}</p>
    ${c.total ? `<p class="tip"><b>Try next</b> &nbsp; ${i.action}</p>` : ""}
    ${i.byAgent.map(x=>`<p><b>${labels[x.agent]}</b> · Previous ${pct(x.previous.rate)} (${x.previous.hits}/${x.previous.total}) → Current ${pct(x.current.rate)} (${x.current.hits}/${x.current.total}) · ${x.delta === null ? "Insufficient history" : x.delta + " pp"} · ${x.current.partial} of ${x.current.sessions} current sessions incomplete</p>`).join("")}
    ${events ? `<details class="evidence"><summary>Inspect evidence · ${c.total} current${i.baselineEvidence ? " · "+i.previous.total+" baseline" : ""}</summary>
    <p>Use <code>ruve-lens evidence &lt;session-id&gt;</code> in this project to locate the original log. A missing match shows the event that made the session eligible.</p>
    <div class="scroll"><table><thead><tr><th>UTC date</th><th>Agent</th><th>Session ID</th><th>Rule</th><th>Log lines</th></tr></thead><tbody>${events}</tbody></table></div></details>` : ""}
    </div></details>`
}

export function html(a: Assessment, demo = false, historyHint?:string): string {
  const {window:w, coverage:c, artifacts:config} = a
  const comparison = a.comparison
  const agentRows = a.resources.byAgent
  const byId = (id: string) => a.indicators.find(i => i.id === id)!
  const first = a.priorities.length ? byId(a.priorities[0]) : undefined
  const comparable = a.indicators.filter(i=>i.direction !== "context" && i.delta !== null)
  // Stable sort keeps registry order on ties. Never mix descriptive and directional signals.
  const lead = comparable.sort((x,y)=>Math.abs(y.delta!) - Math.abs(x.delta!))[0]
  const complete = c.current - c.excludedPartial
  const enough = a.indicators.some(i=>i.direction !== "context" && i.current.total >= 5)
  const fallback = !c.current ? "No sessions in this period" : !complete ? "Only incomplete sessions" :
    !enough ? "Too little evidence" : "No comparable history"
  const next = !c.current ? historyHint ?? "Run ruve-lens doctor to check the project, source and date range." :
    !complete ? "Check for missing tool results and export complete logs." :
    !enough ? "Collect five eligible sessions for a practice before choosing a priority." :
    "No practice crossed the action threshold. Check coverage and compare again next period."
  const gains = a.indicators.filter(i => i.trend === "improving").length
  const issues = c.unrecognized + c.unreadable
  const setup = [
    ["Project instructions",config.instructions.map(escape).join(", ")],["Skills folder",config.skills],
    ["Test configuration",config.testSetup], ["CI configuration",config.ci], ["Git HEAD log",config.gitHistory]
  ]
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Ruve Lens · ${escape(a.project)}</title><style>${style}</style></head>
<body id="overview"><header><div class="wrap top"><a class="brand" href="#overview">${mark}<span>Ruve Lens</span></a>
<span class="private"><i></i> Offline report</span></div></header>
<main class="wrap">
<div class="title"><div><small>${demo ? "Sample report · " : ""}${escape(a.project)}</small><h1>Practice snapshot</h1></div>
<div class="dates">${when(w.from)} – ${when(w.through)}</div></div>
<div class="meta"><b>${c.current ? complete+" of "+c.current+" sessions complete" : "No matching sessions"}</b>${comparison ? `<span>Baseline · ${w.previousFrom} – ${comparison.through}</span>` : ""}${issues ? `<span>${issues} file issues</span>` : ""}</div>
<div class="cards">
<article class="signal"><small>What changed</small>
${lead ? `<h2><a href="#detail-${lead.id}">${lead.title} →</a></h2>
<div class="movement"><strong>${pct(lead.previous.rate)} → ${pct(lead.current.rate)}</strong>
<b class="${lead.trend}">${delta(lead)}</b></div>
<p>${lead.previous.hits}/${lead.previous.total} ${comparison ? "baseline" : "prior "+w.days+" days"} · ${lead.current.hits}/${lead.current.total} now</p>` :
`<h2>${fallback}</h2><p>Change needs five eligible sessions in each of two ${w.days}-day periods.</p>`}
</article>
<article class="focus"><small>Next step</small><h2>${first?.title ?? (enough ? "Keep monitoring" : "Check coverage")}</h2>
<p>${first ? first.action : escape(next)}</p>
<a href="${first ? "#detail-"+first.id : "#resources"}">${first ? "See evidence · "+first.current.hits+"/"+first.current.total+" matched" : "View coverage"} →</a></article>
</div>
<div class="explore">
<details class="chapter"><summary>Trends <span>Weekly changes</span></summary>
<section id="progress"><h2>Progress over time</h2>${baselineReport(a,demo)}<p>${gains} improving practices. Compared with the ${w.days} days starting ${when(w.previousFrom)}. Change is in percentage points (pp), with at least five eligible sessions in each period.</p>
<div class="panel scroll"><table><thead><tr><th>Practice</th><th>Previous</th><th>Current</th><th>Weekly matches</th><th>Trend</th></tr></thead><tbody>
${a.indicators.map(i=>`<tr><td>${i.title}</td><td>${pct(i.previous.rate)} <span>(${i.previous.hits}/${i.previous.total})</span></td>
<td>${pct(i.current.rate)}</td><td><div class="weeks">${i.weekly.map(b=>`<span title="${b.from} – ${b.through} · ${b.hits}/${b.total}" style="--rate:${b.rate ?? 0}%">${pct(b.rate)}</span>`).join("")}</div></td><td class="${i.trend}">${i.trend}</td></tr>`).join("")}
</tbody></table></div></section>
</details>
<details class="chapter"><summary>Evidence <span>All practices &amp; rules</span></summary>
<section id="practices"><h2>Engineering practices</h2><p>Expand any row to see the rule, its limitations and the underlying events.</p>
<div class="panel"><div class="columns"><span>Indicator</span><span>Evidence</span><span>Match rate</span><span></span><span>Sessions</span><span>Change</span></div>
${a.indicators.map(indicator).join("")}</div>
<details class="method"><summary>How the rules work · v${a.framework}</summary>
<p>Counts show matching sessions over eligible sessions. No eligible evidence gives a dash. A strength requires at least 80% favorable results across five or more sessions. Fewer repeated failures are favorable. Other directional measures favor a higher rate. Opportunities fall below 80% and are ordered by number of unfavorable sessions. Ties use the table order. These thresholds are coaching conventions.</p>
<p>Observed means an explicit recorded event. Derived combines recorded events. Inferred means a fixed heuristic. Inferences and compactions are descriptive and never drive priorities. Missing matches can reflect missing telemetry. The snapshot shows the largest absolute percentage-point change among comparable directional practices. Ties use table order. The next step uses the first priority. The report uses local rules and fixed text only.</p></details></section>
</details>
<details class="chapter"><summary>Strengths &amp; priorities <span>Practice goals</span></summary>
<section id="actions"><h2>What’s working</h2>
<div class="strengths">${a.strengths.map(byId).map(i=>`<a class="good" href="#detail-${i.id}"><b>✓</b><span>${i.id === "retries" ? "No repeated failures" : i.title}</span><strong>${i.good}/${i.current.total}</strong></a>`).join("") ||
"No strengths met the reporting threshold."}</div>
<h3>Priorities in order</h3>
${a.priorities.map(byId).map((i,n)=>`<p><a href="#detail-${i.id}"><b>${n+1}. ${i.title} →</b></a> · ${i.current.total-i.good} of ${i.current.total} outside target</p>`).join("") || "No prioritized changes for this period."}</section></details>
<details class="chapter"><summary>Delivery <span>Plans, PRs &amp; workflows</span></summary>
<section id="delivery"><h2>Repository outcomes</h2>
<p>Lagging indicators from optional local exports. These cover the supplied repository sample across all contributors, independent of session filters. A change cannot establish agent impact. Check that both periods are covered before interpreting it.</p>
<div class="tasks">${a.delivery.map(d=>{
  const sample = (s:typeof d.current) => s.value === null ? "—" : s.value + d.unit + " (n=" + s.total + ")"
  return `<article><small>GitHub CLI · --${d.source}</small><h3>${d.title}</h3>${d.supplied ?
    `<p>${sample(d.previous)} → <b>${sample(d.current)}</b></p>
    <p>${d.delta === null ? "Need five observations per period for change" : (d.delta > 0 ? "+" : "") + d.delta + (d.source === "prs" ? " h" : " pp")}</p>
    <p>${d.source === "prs" ? "Open to merge, grouped by merge date." : "Success among success and failure runs, grouped by creation date."} Across all dates, ${d.accepted} accepted, ${d.skipped} skipped, ${d.duplicates} duplicates.</p>
    ${d.action ? `<p class="tip">${d.action}</p>` : ""}
    <details><summary>Inspect export rows</summary>${[d.previous,d.current].map((s,i)=>`<p>${i?"Current":"Previous"} · ${s.evidence.map(e=>"#"+e.row+" ("+new Date(e.at).toISOString().slice(0,10)+", "+Number(e.value.toFixed(2))+d.unit+")").join(", ") || "—"}</p>`).join("")}</details>` :
    `<p>No export supplied. Add <code>--${d.source} ${d.source}.json</code> to analyze a local snapshot.</p>`}</article>`
}).join("")}</div></section>
${planReport(a.planning)}
</details>
<details class="chapter"><summary>Coverage <span>Sources, time &amp; tokens</span></summary>
<section id="resources" tabindex="-1"><h2>Resources &amp; coverage</h2>
<p>${agentRows.map(x=>labels[x.agent]+" "+x.sessions).join(" · ") || "No sessions in this period"} · ${c.excludedPartial} incomplete sessions excluded from practice rates. ${c.unreadable} unreadable and ${c.unrecognized} unrecognized files.</p>
<p>Token totals include only recorded values. Parentheses show sessions reporting that field. Active time sums gaps of up to five minutes between recorded actions.</p>
<div class="panel scroll"><table><thead><tr><th>Agent</th><th>Sessions</th><th>Input</th><th>Output</th><th>Cache read</th><th>Cache write</th><th>Median active</th></tr></thead><tbody>
${agentRows.map(x=>`<tr><td>${labels[x.agent]}</td><td>${x.sessions}</td>${[x.input,x.output,x.cacheRead,x.cacheWrite].map(u=>`<td>${fmt(u.total)} <span>(${u.reporting})</span></td>`).join("")}<td>${Math.round(x.medianActiveSeconds!/60)} min</td></tr>`).join("")}
</tbody></table></div>
${agentRows.map(x=>`<p>${labels[x.agent]} · ${x.partial} incomplete sessions · ${x.missingResults} calls without results · ${x.unknownResults} results without a usable status</p>`).join("")}
<details class="method"><summary>Session durations and recorded tokens</summary><div class="scroll"><table><thead><tr><th>Session</th><th>Agent</th><th>Elapsed</th><th>Active estimate</th><th>Input</th><th>Output</th></tr></thead><tbody>
${a.resources.sessions.map(x=>`<tr><td><code>${x.id}</code></td><td>${labels[x.agent]}</td><td>${x.elapsedSeconds}s</td><td>${x.activeSeconds}s</td><td>${fmt(x.tokens.input ?? null)}</td><td>${fmt(x.tokens.output ?? null)}</td></tr>`).join("")}</tbody></table></div></details>
<h3>Project setup</h3><p>Current snapshot only. File presence cannot establish usage.</p>
<div class="panel setup">${setup.map(([name,v])=>`<div><b>${name}</b><span>${typeof v === "string" && v || (v ? "Detected" : "Not detected")}</span></div>`).join("")}</div>
<p>Sources detected &nbsp; ${c.stores.map(x=>labels[x]).join(" · ") || "None"} &nbsp; / &nbsp; ${c.matched} matching sessions across all dates &nbsp; / &nbsp; ${c.duplicates} duplicate logs skipped</p></section>
</details></div>
<footer><a href="#overview">Back to top ↑</a> &nbsp; / &nbsp; Ruve Lens &nbsp; / &nbsp; Framework ${a.framework} &nbsp; / &nbsp; UTC dates &nbsp; / &nbsp; ${demo ? "Synthetic example data" : "Local analysis"}</footer>
</main></body></html>`
}

function planReport(p:Assessment["planning"]) {
  const periods = [p.previous,p.current]
  const value = (n:number|null,unit:string)=>n === null ? "—" : n+unit
  return `<section id="plans"><h2>From plan approval to merge</h2>
<p>Explicit PR links only. A spec revision after approval and through merge is a rework proxy. It may reflect intentional scope changes. Neither measure identifies an author or agent effect.</p>
<div class="panel scroll"><table><thead><tr><th>Period</th><th>Merged PRs</th><th>Approvals</th><th>Median to merge</th><th>Revision histories</th><th>Revised specs</th></tr></thead><tbody>
${periods.map((s,i)=>`<tr><td>${i?"Current":"Previous"}</td><td>${s.merged ?? "—"}</td><td>${s.approvals}</td><td>${value(s.medianHours," h")}</td><td>${s.histories}</td><td>${value(s.revisedPercent,"%")}${s.histories ? " ("+s.revised+"/"+s.histories+")" : ""}</td></tr>`).join("")}
</tbody></table></div>
<p>Change with five eligible PRs per period · Median ${value(p.hoursDelta," h")} · Revised share ${value(p.revisedDelta," pp")}</p>
${p.supplied ? `<p>Plan export across all dates · ${p.invalidId} invalid IDs · ${p.duplicates} duplicate rows · ${p.unmatched ?? "—"} unmatched numbers</p>` : ""}
${periods.map((s,i)=>Object.keys(s.reasons).length ? `<p><b>${i?"Current":"Previous"}</b> · ${Object.entries(s.reasons).map(([reason,n])=>n+" × "+escape(reason)).join(" · ")}</p>` : "").join("")}
${p.guidance.length ? `<p class="tip">${p.guidance.map(escape).join(" ")}</p>` : ""}
${periods.some(s=>s.merged) ? `<details class="method"><summary>Inspect linked export rows</summary><div class="scroll"><table>
<thead><tr><th>Period</th><th>PR row</th><th>Plan row</th><th>Hours</th><th>Revised</th><th>Missing evidence</th></tr></thead><tbody>
${periods.map((s,i)=>s.evidence.map(e=>`<tr><td>${i?"Current":"Previous"}</td><td>${e.prRow}</td><td>${e.planRow ?? "—"}</td><td>${e.hours?.toFixed(2) ?? "—"}</td><td>${e.revised === null ? "—" : e.revised ? "Yes" : "No"}</td><td>${escape(e.reason ?? "—")}</td></tr>`).join("")).join("")}</tbody></table></div></details>` : ""}</section>`
}

function baselineReport(a:Assessment,demo:boolean) {
  const b = a.comparison
  if (!b) return ""
  const examples = [...new Set(b.tokens.flatMap(t=>t.inspect ?? []))]
  return `<p>Baseline · ${a.coverage.previous} sessions, ${b.partial} incomplete. Current · ${a.coverage.current} sessions, ${a.coverage.excludedPartial} incomplete. Compare each agent separately if your tool mix changed.</p>
  <h3>Median tokens per complete session</h3>
  <p>Counts show reporting sessions over complete sessions. Change needs five reporting sessions on each side. Higher usage can reflect different tasks. Inspect the largest sessions before changing your workflow.</p>
  ${b.tokens.length ? `<div class="panel scroll"><table><thead><tr><th>Agent</th><th>Field</th><th>Baseline</th><th>Current</th><th>Change</th></tr></thead><tbody>
  ${b.tokens.map(t=>`<tr><td>${labels[t.agent]}</td><td>${t.field}</td>${[t.previous,t.current].map(s=>`<td>${fmt(s.median)} (${s.reporting}/${s.complete})</td>`).join("")}<td>${fmt(t.delta)}</td></tr>`).join("")}
  </tbody></table></div>` : "<p>No matching sessions.</p>"}
  ${examples.map(id=>{
    const fields = b.tokens.filter(t=>t.inspect===id)
    const source = demo ? `synthetic session <code>${id}</code> below` : `<code>ruve-lens evidence ${id}</code> with the same source options`
    return `<p class="tip">${labels[fields[0].agent]} · Median ${fields.map(t=>t.field).join(" and ")} usage rose. Inspect ${source}. Check task scope and repeated steps before drawing conclusions.</p>`
  }).join("")}
  <details class="method"><summary>Compare session token evidence</summary>
  <div class="scroll"><table><thead><tr><th>Period</th><th>Agent</th><th>Session</th><th>Input</th><th>Output</th></tr></thead><tbody>
  ${[b.sessions,a.resources.sessions].map((rows,i)=>rows.filter(s=>!s.partial).map(s=>`<tr><td>${i?"Current":"Baseline"}</td><td>${labels[s.agent]}</td><td><code>${s.id}</code></td><td>${fmt(s.tokens.input ?? null)}</td><td>${fmt(s.tokens.output ?? null)}</td></tr>`).join("")).join("")}
  </tbody></table></div></details>`
}

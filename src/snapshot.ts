import type { Assessment } from "./assessment.js"

type Indicator = Assessment["indicators"][number]
type View = {item:Indicator, mode:"comparison"|"coverage"}
const names:Record<string,string> = {
  verification:"Verify", planning:"Plan", context:"Explore", review:"Review",
  retries:"Retries", recovery:"Recover", outcome:"Checks"
}

export function comparable(i:Indicator) {
  return i.delta !== null && i.byAgent.every(row=>
    row.previous.total*i.current.total === row.current.total*i.previous.total)
}

export function selectViews(a:Assessment): View[] {
  const eligible = a.indicators.filter(i=>i.direction !== "context" && i.current.total >= 5)
  const changes = eligible.filter(comparable).sort((x,y)=>Math.abs(y.delta!) - Math.abs(x.delta!))
  const priority = a.priorities.flatMap(id=>eligible.filter(i=>i.id===id))
  const ordered = [...changes.slice(0,1),...priority,...changes,...eligible]
  return [...new Set(ordered)].slice(0,3).map(item=>({item,mode:comparable(item)?"comparison":"coverage"}))
}

function strip(sample:Indicator["current"], label:string, previous=false) {
  const {hits,total,rate} = sample
  const marks = total <= 32 ? Array.from({length:total},(_,n)=>`<i class="${n<hits?"filled":"blank"}"></i>`).join("") :
    `<i class="filled" style="flex:${hits}"></i><i class="blank" style="flex:${total-hits}"></i>`
  return `<div class="sample${previous?" past":""}"><div>${label}<span>${hits} of ${total}</span><strong>${rate}%</strong></div>
    <div class="strip" aria-hidden="true">${marks}</div></div>`
}

function render({item:i,mode}:View, index:number, baseline:boolean) {
  const compare = mode==="comparison"
  const label = compare ? (i.delta! > 0 ? "+" : "")+i.delta+" pp" : "Current only"
  const note = compare ? "" : i.delta===null ? "No comparable history · need 5 eligible sessions per period." :
    "Agent mix changed. Compare one agent at a time."
  return `<div class="view cards" id="view-${index}" data-mode="${mode}" role="group" aria-label="${i.title}">
    <article class="signal"><div class="chart-title"><h2>${i.title}</h2><b class="${compare?i.trend:""}">${label}</b></div>
    ${compare?strip(i.previous,baseline?"Baseline":"Previous",true):""}
    ${strip(i.current,"Current")}
    <p>${note || (i.direction==="lower"?"Fewer matches are better":"Matches among eligible sessions")}</p></article>
    <article class="focus"><small>Next step</small><p>${i.action}</p>
    <a href="#records-${i.id}">Inspect ${i.current.total} current sessions →</a></article></div>`
}

export function snapshot(a:Assessment, safeHint?:string) {
  const views = selectViews(a)
  if (!views.length) {
    const c = a.coverage
    const [title,action] = !c.current ? ["No sessions in this period",safeHint || "Run ruve-lens doctor to locate project logs."] :
      c.current===c.excludedPartial ? ["Only incomplete sessions","Check the logs for missing tool results."] :
      ["Too little evidence","Collect five eligible sessions for one practice."]
    return `<article class="empty"><h2>${title}</h2><p>${action}</p><a href="#resources">Check coverage →</a></article>`
  }
  const controls = views.length===1 ? "" : views.map(({item},n)=>
    `<input type="radio" name="finding" id="pick-${n}" aria-controls="view-${n}"${n===0?" checked":""}><label for="pick-${n}">${names[item.id] ?? item.group}</label>`).join("")
  return `<fieldset class="picker"><legend>Choose a practice</legend>${controls}
    ${views.map((v,n)=>render(v,n,!!a.comparison)).join("")}</fieldset>`
}

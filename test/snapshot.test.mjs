import { test } from "node:test"
import assert from "node:assert/strict"
import { demo } from "../dist/demo.js"
import { assess } from "../dist/assessment.js"
import { selectViews } from "../dist/snapshot.js"
import { html } from "../dist/report.js"

const input = demo()
const snapshot = report=>report.split('<div class="explore">')[0].split('<main class="wrap">')[1]
const current = input.sessions.filter(s=>s.events.at(-1).at >= Date.parse("2026-04-01"))

test("snapshot limits the first view and retains all drilldowns without changing data",()=>{
  const result = assess(input)
  const json = JSON.stringify(result)
  const report = html(result)
  const first = snapshot(report)
  assert.deepEqual(selectViews(result).map(v=>v.item.id),["verification","review","planning"])
  assert.equal(first.match(/type="radio"/g).length,3)
  assert.equal(first.match(/ checked/g).length,1)
  const selected = first.split('id="view-1"')[0]
  assert.equal(selected.match(/Next step/g).length,1)
  assert.match(selected,/10 of 24.*42%/)
  assert.match(selected,/16 of 24.*67%/)
  assert.equal(selected.match(/class="filled"/g).length,26)
  assert.match(selected,/href="#records-verification"/)
  assert.match(first,/href="#records-review"/)
  assert.match(report,/id="records-review"/)
  assert.doesNotMatch(first,/<table|<details|Weekly matches/)
  assert.equal(report.match(/<details class="chapter">/g).length,5)
  assert.doesNotMatch(report,/<details[^>]* open/)
  for (const i of result.indicators) {
    assert.ok(report.includes('id="detail-'+i.id+'"'))
    assert.ok(report.includes(i.condition))
  }
  for (const label of ["Weekly matches","Inspect evidence","How the rules work","Median PR cycle time",
    "From plan approval to merge","Session durations and recorded tokens","Project setup"])
    assert.ok(report.includes(label),label)
  assert.equal(JSON.stringify(result),json)
})

test("empty, incomplete, low sample and single-period snapshots distinguish missing comparisons",()=>{
  for (const [sessions,reason] of [
    [[],"No sessions in this period"],
    [current.map(s=>({...s,partial:true})),"Only incomplete sessions"],
    [current.slice(0,3),"Too little evidence"],
    [current,"No comparable history"]
  ]) {
    const first = snapshot(html(assess({...input,sessions})))
    assert.ok(first.includes(reason),reason)
    assert.doesNotMatch(first,/ pp|undefined|null|NaN|class="sample past"/)
    if (reason==="No comparable history") assert.match(first,/data-mode="coverage"/)
    else assert.doesNotMatch(first,/class="strip"|type="radio"/)
  }
})

test("observed zero and declines remain visible while descriptive changes stay out",()=>{
  const result = assess(input)
  const sessions = input.sessions.map(s=>current.includes(s) ?
    {...s,events:s.events.filter(e=>e.kind !== "check")} : s)
  const first = snapshot(html(assess({...input,sessions})))
  assert.match(first,/0 of 24.*0%/)
  assert.match(first,/-42 pp/)
  const descriptive = result.indicators.find(i=>i.direction==="context")
  descriptive.delta=100
  assert.ok(!snapshot(html(result)).includes("#records-"+descriptive.id))
})

test("equal rates remain comparable, changed agent shares and one-sided samples suppress deltas",()=>{
  const previous = current.map(s=>({...s,id:"prior-"+s.id,events:s.events.map(e=>({...e,at:e.at-30*86400000}))}))
  const same = assess({...input,sessions:[...current,...previous]})
  assert.equal(selectViews(same)[0].mode,"comparison")
  assert.match(snapshot(html(same)),/>0 pp</)
  for (const past of [previous.slice(1),previous.filter(s=>s.agent==="claude-code"),[]]) {
    const result = assess({...input,sessions:[...current,...past]})
    const first = snapshot(html(result))
    assert.match(first,/data-mode="coverage"/)
    assert.doesNotMatch(first,/data-mode="comparison"| pp</)
    if (past.length) assert.match(first,/Agent mix changed/)
  }
})

test("large denominators keep exact counts and use proportional continuous bars",()=>{
  const sessions = Array.from({length:81},(_,n)=>({...current[n%current.length],id:String(n)}))
  const first = snapshot(html(assess({...input,sessions})))
  assert.match(first,/of 81/)
  assert.match(first,/style="flex:\d+"/)
  assert.ok(first.match(/class="filled"/g).length<=3)
})

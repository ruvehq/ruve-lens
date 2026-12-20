import { test } from "node:test"
import assert from "node:assert/strict"
import { demo } from "../dist/demo.js"
import { assess } from "../dist/assessment.js"
import { html } from "../dist/report.js"

const input = demo()
const snapshot = report=>report.split('<div class="explore">')[0].split('<main class="wrap">')[1]
const current = input.sessions.filter(s=>s.events.at(-1).at >= Date.parse("2026-04-01"))

test("snapshot limits the first view and retains all drilldowns without changing data",()=>{
  const result = assess(input)
  const json = JSON.stringify(result)
  const report = html(result)
  const first = snapshot(report)
  assert.equal(first.match(/<article /g).length,2)
  assert.equal(first.match(/Next step/g).length,1)
  assert.match(first,/42% → 67%/)
  assert.match(first,/href="#detail-verification"/)
  assert.match(first,/href="#detail-review"/)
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
    assert.doesNotMatch(first,/0%| pp|undefined|null|NaN/)
    if (sessions.length < 5) assert.doesNotMatch(first,/See evidence/)
  }
})

test("observed zero and declines remain visible while descriptive changes stay out",()=>{
  const result = assess(input)
  const sessions = input.sessions.map(s=>current.includes(s) ?
    {...s,events:s.events.filter(e=>e.kind !== "check")} : s)
  const first = snapshot(html(assess({...input,sessions})))
  assert.match(first,/42% → 0%/)
  assert.match(first,/-42 pp/)
  const descriptive = result.indicators.find(i=>i.direction==="context")
  descriptive.delta=100
  assert.ok(!snapshot(html(result)).includes("#detail-"+descriptive.id))
})

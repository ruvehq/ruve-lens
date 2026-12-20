import { test } from "node:test"
import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from "node:fs"
import { join, resolve } from "node:path"
import { tmpdir } from "node:os"

const cli = resolve("dist/cli.js")
function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(),"ruve-test-"))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const project = join(dir,"project")
  const claude = join(dir,"claude","projects","project")
  const copilot = join(dir,"copilot","session-state","example")
  for (const path of [join(project,".git"),claude,copilot]) mkdirSync(path,{recursive:true})
  function run(...args) {
    return execFileSync(process.execPath,[cli,...args],{cwd:project,encoding:"utf8",stdio:"pipe",
      env:{...process.env,CLAUDE_CONFIG_DIR:join(dir,"claude"),COPILOT_HOME:join(dir,"copilot")}})
  }
  function save(path,rows) {
    writeFileSync(path,rows.map((row,i)=>JSON.stringify({timestamp:"2026-04-20T12:0"+i+":00Z",...row})).join("\n"))
  }
  return {dir,project,claude,copilot,run,save}
}

test("real file discovery, isolation, deduplication, evidence lookup, privacy and repeatable output", t=>{
  const {dir,project,claude,copilot,run,save} = fixture(t)
  const secret = "DO_NOT_REPORT_THIS_VALUE"
  writeFileSync(join(project,"CLAUDE.md"),secret)
  writeFileSync(join(project,"package.json"),JSON.stringify({scripts:{test:secret}}))
  const records = [
    {type:"user",message:{content:secret}},
    {type:"assistant",message:{content:[{type:"tool_use",id:"edit",name:"Edit",input:{file_path:secret}}]}},
    {type:"user",message:{content:[{type:"tool_result",tool_use_id:"edit",content:secret}]}},
    {type:"assistant",message:{content:[{type:"tool_use",id:"check",name:"Bash",input:{command:"npm test "+secret}}]}},
    {type:"user",message:{content:[{type:"tool_result",tool_use_id:"check",content:secret}]}}
  ].map(r=>({...r,cwd:project,sessionId:secret}))
  const log = join(claude,"a.jsonl")
  save(log,records)
  save(join(claude,"b.jsonl"),records)
  save(join(claude,"other.jsonl"),records.map(r=>({...r,cwd:project+"-other",sessionId:"other"})))
  save(join(copilot,"events.jsonl"),[
    {type:"session.start",data:{sessionId:"copilot",context:{cwd:project}}},
    {type:"user.message",data:{content:secret}},
    {type:"tool.execution_start",data:{toolName:"edit",toolCallId:"a",arguments:{path:secret}}},
    {type:"tool.execution_complete",data:{toolCallId:"a",success:true}},
    {type:"session.shutdown",data:{modelMetrics:{example:{usage:{inputTokens:100,outputTokens:60}}}}}
  ])
  const json = ["--as-of","2026-04-30","--format","json"]
  const raw = run(...json)
  const a = JSON.parse(raw)
  assert.equal(a.coverage.current,2)
  assert.equal(a.coverage.duplicates,1)
  assert.equal(a.artifacts.testSetup,true)
  assert.deepEqual(a.artifacts.instructions,["CLAUDE.md"])
  assert.equal(a.indicators[0].current.rate,50)
  assert.equal(a.resources.byAgent[1].input.total,100)
  assert.equal(raw,run(...json))
  const ref = a.indicators[0].evidence.find(r=>r.hit).events[0]
  assert.equal(JSON.parse(run("evidence",ref.session)),log)
  const path = join(dir,"report.html")
  run("--as-of","2026-04-30","--output",path,"--no-open")
  for (const text of [raw,readFileSync(path,"utf8")]) {
    assert.ok(!text.includes(secret))
    assert.ok(!text.includes(dir))
    assert.ok(!text.includes("npm test "))
  }
  assert.throws(()=>run("--output",path,"--no-open"),/EEXIST/)
  assert.equal(JSON.parse(run(...json,"--agent","copilot-cli")).coverage.current,1)
  assert.equal(JSON.parse(run(...json,"--source",log)).coverage.current,1)
  assert.match(run("explain","verification"),/Derived/)
})

test("empty and malformed inputs do not create findings",t=>{
  const {project,claude,run} = fixture(t)
  assert.match(run("doctor"),/No matching sessions/)
  const log = join(claude,"partial.jsonl")
  writeFileSync(log,JSON.stringify({type:"user",cwd:project,timestamp:"2026-04-10T00:00:00Z",message:{content:"hi"}})+"\n{")
  const result = JSON.parse(run("--format","json","--as-of","2026-04-30"))
  assert.equal(result.coverage.excludedPartial,1)
  assert.ok(result.indicators.every(i=>i.status==="unavailable"))
  assert.throws(()=>run("--agent","unknown"))
  assert.throws(()=>run("--days","0","--format","json"))
})

test("delivery snapshots are optional, bounded to UTC periods, deduplicated and private", t=>{
  const {dir,run} = fixture(t)
  const prs = join(dir,"prs.json"), runs = join(dir,"runs.json")
  const args = ["analyze","--days","1","--as-of","2026-04-30"]
  const json = (...flags)=>JSON.parse(run(...args,"--format","json",...flags))
  assert.equal(json().delivery[0].accepted,null)
  const merged = {number:1,createdAt:"2026-04-29T23:30:00Z",mergedAt:"2026-04-30T00:00:00Z",title:"PRIVATE_SENTINEL"}
  writeFileSync(prs,JSON.stringify([merged,merged,null,{...merged,number:2,mergedAt:"2026-05-01T00:00:00Z"}]))
  const rows = Array.from({length:10},(_,i)=>({databaseId:i+1,createdAt:i<5?merged.createdAt:merged.mergedAt,
    conclusion:i<5?"success":"failure",name:"PRIVATE_SENTINEL"}))
  writeFileSync(runs,JSON.stringify([...rows,{...rows[0],databaseId:12,conclusion:"cancelled"}]))
  const flags = ["--prs",prs,"--runs",runs]
  const report = json(...flags)
  const [pr,ci] = report.delivery
  assert.equal(pr.current.value,0.5)
  assert.equal(pr.current.total,1)
  assert.equal(pr.duplicates,1)
  assert.equal(pr.skipped,1)
  assert.equal(pr.previous.value,null)
  assert.equal(pr.delta,null)
  assert.equal(ci.skipped,1)
  assert.equal(ci.current.value,0)
  assert.equal(ci.delta,-100)
  assert.match(ci.action,/failed runs/)
  assert.doesNotMatch(JSON.stringify(report),/PRIVATE_SENTINEL/)
  const out = join(dir,"delivery.html")
  run(...args,...flags,"--no-open","--output",out)
  const html = readFileSync(out,"utf8")
  assert.match(html,/-100 pp/)
  assert.doesNotMatch(html,/PRIVATE_SENTINEL/)
  writeFileSync(prs,"PRIVATE_SENTINEL")
  assert.throws(()=>json(...flags),/regular JSON array/)
  assert.throws(()=>run("demo",...flags),/analyze or doctor/)
})

test("explicit plan links preserve missing histories, UTC ordering and privacy across outputs",t=>{
  const {dir,run} = fixture(t)
  const prs = join(dir,"merged.json"), plans = join(dir,"plans.json")
  const createdAt = "2026-04-20T01:00:00Z", mergedAt = "2026-04-20T05:00:00Z"
  const approvedAt = "2026-04-20T00:00:00Z", after = "2026-04-21T00:00:00Z"
  const ids = [9912345,2,3,4,5,6,7,8,9]
  const rows = ids.map(number=>({number,createdAt,mergedAt}))
  writeFileSync(prs,JSON.stringify([...rows,rows[0],{...rows[8],mergedAt:after}]))
  const records = [
    {number:2,approvedAt:mergedAt,specRevisions:[]},
    {number:ids[0],approvedAt,specRevisions:[after,mergedAt,approvedAt,mergedAt],body:"PRIVATE_SENTINEL"},
    {number:ids[0],approvedAt,specRevisions:[approvedAt,mergedAt,after]},
    {number:3,approvedAt},{number:4,approvedAt:after},
    {number:5,approvedAt,specRevisions:["2026-02-30T00:00:00Z"]},
    {number:6,approvedAt},{number:6,approvedAt:createdAt},
    {number:7,approvedAt:"bad"},{number:"8",approvedAt},{number:10,approvedAt},
    {number:9,approvedAt}]
  writeFileSync(plans,JSON.stringify(records))
  const flags = ["--as-of","2026-04-30","--plans",plans,"--prs",prs]
  const raw = run(...flags,"--format","json")
  const p = JSON.parse(raw).planning
  assert.equal(p.duplicates,2)
  assert.equal(p.unmatched,1)
  assert.equal(p.invalidId,1)
  assert.equal(p.current.merged,9)
  assert.equal(p.current.approvals,4)
  assert.equal(p.current.histories,2)
  assert.equal(p.current.revisedPercent,50)
  assert.equal(p.current.medianHours,5)
  assert.equal(p.current.evidence[0].planRow,2)
  assert.equal(p.current.evidence[1].hours,0)
  assert.equal(p.current.reasons["Conflicting merge dates"],1)
  assert.equal(p.current.reasons["Conflicting plan rows"],1)
  assert.equal(p.current.reasons["No matching plan"],1)
  assert.equal(p.hoursDelta,null)
  assert.equal(p.previous.revisedPercent,null)
  const doctor = run("doctor",...flags)
  assert.equal(JSON.parse(doctor).planning.current.approvals,4)
  assert.doesNotMatch(doctor,/prRow/)
  const out = join(dir,"plans.html")
  const summary = run(...flags,"--output",out,"--no-open")
  const html = readFileSync(out,"utf8")
  for (const output of [raw,doctor,summary,html]) {
    assert.doesNotMatch(output,/PRIVATE_SENTINEL|9912345/)
    assert.match(output,/Approval after merge/)
  }
  writeFileSync(plans,JSON.stringify(records.reverse()))
  assert.deepEqual(JSON.parse(run(...flags,"--format","json")).planning.current.reasons,p.current.reasons)
})

test("plan demo compares independent denominators and doctor explains missing sources",t=>{
  const {run} = fixture(t)
  const p = JSON.parse(run("demo","--format","json")).planning
  assert.equal(p.current.approvals,9)
  assert.equal(p.current.histories,8)
  assert.equal(p.hoursDelta,-10)
  assert.equal(p.revisedDelta,-25)
  const empty = JSON.parse(run("doctor")).planning
  assert.equal(empty.current.medianHours,null)
  assert.equal(empty.current.revised,null)
  assert.match(empty.guidance.join(" "),/--prs.*--plans/)
})

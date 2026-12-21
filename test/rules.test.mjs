import { test } from "node:test"
import assert from "node:assert/strict"
import { demo } from "../dist/demo.js"
import { assess } from "../dist/assessment.js"
import { rules } from "../dist/rules.js"
import { commandKind, Reader } from "../dist/adapters.js"

const session = demo()
const byId = (result,id) => result.indicators.find(i => i.id === id)
const run = (sessions) => assess({...session,sessions})

test("both agents support verification independent of token availability", () => {
  for (const agent of ["claude-code","copilot-cli"]) {
    const result = assess(demo(30,"2026-04-30",agent))
    const i = byId(result,"verification")
    assert.equal(i.current.total,12)
    assert.equal(i.current.hits,8)
    assert.equal(i.trend,"improving")
    if (agent === "copilot-cli") assert.equal(result.resources.byAgent[0].input.total,null)
    else assert.ok(result.resources.byAgent[0].input.total > 0)
  }
})

test("every rule has positive, negative, incomplete and missing observations", () => {
  const result = assess(session)
  const empty = run([])
  const partial = run(session.sessions.map(s => ({...s,partial:true})))
  for (const rule of rules) {
    const item = byId(result,rule.id)
    assert.ok(item.current.hits > 0 && item.current.hits < item.current.total,rule.id)
    assert.equal(item.current.hits, item.evidence.filter(m => m.hit).length)
    assert.equal(byId(empty,rule.id).current.rate,null)
    assert.equal(byId(partial,rule.id).status,"unavailable")
  }
  assert.deepEqual(result.priorities, ["review","planning","verification"])
  assert.deepEqual(result.strengths, ["context","retries","outcome"])
  assert.deepEqual(partial.priorities,[])
})

test("last edit resets verification and final outcome, invisible edits are ineligible", () => {
  const edit = {kind:"edit",ok:true}
  const check = {kind:"check",ok:true}
  function result(events,id="verification") {return rules.find(r=>r.id===id).evaluate(events)}
  assert.equal(result([check]),undefined)
  assert.equal(result([{kind:"edit"}]),undefined)
  assert.equal(result([edit,check,edit]).hit,false)
  assert.equal(result([edit,check,edit],"outcome"),undefined)
  assert.equal(result([edit,check,{kind:"check",ok:false}],"outcome").hit,false)
  assert.equal(result([edit,check,{kind:"check"}],"outcome"),undefined)
  assert.equal(result([edit,{kind:"check",ok:false}]).hit,true)
})

test("expected command forms and ambiguous shell operations", () => {
  for (const command of ["npm test","pnpm run lint","python -m pytest","go test ./...","cargo clippy","./gradlew test","mvn verify","npx jest"]) {
    assert.equal(commandKind(command),"check",command)
  }
  for (const command of ["echo npm test","npm testimony","rg 'test'","npm test || true","pnpm test; echo ok","git diff","make up"]) {
    assert.notEqual(commandKind(command),"check",command)
  }
})

test("sample sizes, date windows, UTC boundaries and stable tie ordering", () => {
  const at = Date.parse("2026-04-01T00:00:00Z")
  const rows = Array.from({length:5},(_,i) => ({...session.sessions[0],id:String(i),
    events:[{kind:"edit",ok:true,at,line:1},...(i ? [{kind:"check",ok:true,at,line:2}] : [])]}))
  const full = run(rows)
  assert.equal(byId(full,"verification").status, "strength")
  assert.equal(byId(full,"verification").delta,null)
  assert.deepEqual(full.priorities,["planning","context","review"])
  assert.deepEqual(run(rows.slice(1)).strengths,[])
  const prior = run([{...rows[0],events:[{kind:"edit",ok:true,at:at-1}]}])
  assert.equal(prior.coverage.previous,1)
  assert.equal(prior.coverage.current,0)
  assert.throws(()=>assess({...session,asOf:"2026-02-30"}))
})

test("Claude branches and repeated usage snapshots count once", () => {
  const reader = new Reader()
  const rows = [
    {type:"user",uuid:"a",message:{content:"Add tests"}},
    {type:"assistant",uuid:"b",parentUuid:"a",message:{id:"old",usage:{input_tokens:500}}},
    {type:"assistant",uuid:"c",parentUuid:"a",message:{id:"current",usage:{input_tokens:5}}},
    {type:"assistant",uuid:"d",parentUuid:"c",message:{id:"current",usage:{input_tokens:5,output_tokens:10}}},
    {type:"assistant",uuid:"d",parentUuid:"c",message:{id:"current",usage:{input_tokens:5,output_tokens:10}}}
  ]
  rows.forEach((row,i)=>reader.add(JSON.stringify({...row,timestamp:"2026-04-02T10:00:00Z"}),i+1))
  const result = reader.finish("example")
  assert.deepEqual(result.events.map(e=>e.line),[1,3,4])
  assert.deepEqual(result.usage,{input:5,output:10})
})

test("both sources distinguish missing results and malformed statuses",()=>{
  for (const claude of [true,false]) {
    const reader = new Reader()
    function add(row,line) {
      reader.add(JSON.stringify({...row,timestamp:"2026-04-20T10:00:00Z"}),line)
    }
    for (const id of [1,2]) add(claude ?
      {type:"assistant",message:{content:[{type:"tool_use",id:String(id),name:"Edit"}]}} :
      {type:"tool.execution_start",data:{toolName:"edit",toolCallId:String(id)}},id)
    add(claude ? {type:"user",message:{content:[{type:"tool_result",tool_use_id:"1",is_error:"false"}]}} :
      {type:"tool.execution_complete",data:{toolCallId:"1"}},3)
    const result = run([reader.finish("fixture")])
    assert.equal(result.coverage.excludedPartial,1)
    assert.equal(result.resources.byAgent[0].missingResults,1)
    assert.equal(result.resources.byAgent[0].unknownResults,1)
    assert.equal(byId(result,"verification").current.rate,null)
  }
})

test("precommit requires a completed final check and preserves agent denominators",()=>{
  const item = byId(assess(session),"precommit")
  assert.equal(item.byAgent.length,2)
  assert.equal(item.byAgent.reduce((n,x)=>n+x.current.total,0),item.current.total)
  assert.equal(commandKind("git commit --dry-run"),"tool")
  assert.equal(commandKind("git commit && npm test"),"tool")
  const rule = rules.find(r=>r.id==="precommit")
  const edit = {kind:"edit",line:1,resultLine:2,ok:true}
  const check = {kind:"check",line:3,resultLine:4,ok:true}
  const commit = {kind:"commit",line:5,resultLine:6,ok:true}
  assert.equal(rule.evaluate([edit,check,commit]).hit,true)
  assert.equal(rule.evaluate([edit,{...check,resultLine:7},commit]),undefined)
  assert.equal(rule.evaluate([edit,check,{...edit,line:4,resultLine:4},commit]).hit,false)
})

test("custom baseline shares delivery windows and only compares complete reporting samples",()=>{
  const input = demo()
  const baseline = "2026-02-28"
  const gap = assess({...input,baseline})
  assert.equal(gap.delivery[0].previous.value,null)
  assert.equal(gap.planning.previous.merged,0)
  assert.equal(gap.comparison.tokens[0].delta,null)
  const rows = Array.from({length:12},(_,i)=>({...input.sessions[0],agent:"claude-code",id:String(i),
    events:[{kind:"message",line:1,at:Date.parse(i<6 ? baseline : "2026-04-29")}],
    partial:i===11,usage:{input:i<6?0:i,output:i<4?3:undefined}}))
  const result = assess({...input,baseline,sessions:rows})
  const [a,b] = result.comparison.tokens
  assert.equal(a.previous.median,0)
  assert.equal(a.current.median,8)
  assert.equal(a.delta,8)
  assert.equal(a.inspect,"10")
  assert.equal(a.current.complete,5)
  assert.equal(b.previous.reporting,4)
  assert.equal(b.delta,null)
  assert.equal(b.inspect,null)
})

import { test } from "node:test"
import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, rmSync, existsSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"

// Can also exercise an installed package from a clean home.
const cli = resolve(process.env.LENS_TEST_BIN || "dist/cli.js")
function history(t) {
  const home = mkdtempSync(join(tmpdir(),"lens-home-"))
  t.after(()=>rmSync(home,{recursive:true,force:true}))
  const project = join(home,"project")
  const claude = join(home,".claude","projects","-fixture")
  const copilot = join(home,".copilot","session-state")
  mkdirSync(join(project,".git"),{recursive:true})
  function run(...args) {
    return execFileSync(process.execPath,[cli,...args],{cwd:project,encoding:"utf8",stdio:"pipe",
      env:{HOME:home,USERPROFILE:home,LOCALAPPDATA:home,XDG_DATA_HOME:home,PATH:process.env.PATH,
        SystemRoot:process.env.SystemRoot}})
  }
  function save(dir,name,rows) {
    mkdirSync(dir,{recursive:true})
    writeFileSync(join(dir,name),"\uFEFF"+rows.map(r=>JSON.stringify(r)).join("\r\n"))
  }
  function add(id,timestamp,cwd=project) {
    save(claude,id+".jsonl",[
      {type:"user",cwd,sessionId:id,timestamp,message:{content:"PRIVATE_SENTINEL"}},
      {type:"assistant",timestamp,message:{usage:{output_tokens:42},content:[{type:"tool_use",name:"Edit",id:"a"}]}},
      {type:"user",timestamp,message:{content:[{type:"tool_result",tool_use_id:"a"}]}}
    ])
    save(join(copilot,id),"events.jsonl",[
      {type:"session.start",timestamp,data:{sessionId:id,context:{cwd}}},
      {type:"user.message",timestamp,data:{content:"PRIVATE_SENTINEL"}},
      {type:"assistant.message",timestamp,data:{outputTokens:100}}
    ])
  }
  return {home,run,add,save,claude}
}

test("default stores, doctor dry run, stale history, scope and agent-specific latest",t=>{
  const {home,run,add,save,claude} = history(t)
  const empty = JSON.parse(run("doctor","--latest"))
  assert.equal(empty.diagnostics.missingStores.length,2)
  assert.equal(empty.history[0].latest,null)
  assert.match(run("--latest","--no-open","--output",join(home,"empty.html")),/No matching sessions/)
  add("one","2024-02-03T01:00:00Z")
  add("elsewhere","2026-01-01T00:00:00Z",home)
  const row = {type:"user",timestamp:"2024-02-08T00:00:00Z",message:{content:"PRIVATE_SENTINEL"}}
  save(claude,"other.jsonl",[{...row,cwd:join(home,"project")}])
  save(claude,"missing.jsonl",[row])
  save(join(claude,"subagents"),"excluded.jsonl",[row])
  const raw = run("doctor","--as-of","2026-04-30")
  assert.doesNotMatch(raw,/PRIVATE_SENTINEL|lens-home-/)
  const d = JSON.parse(raw)
  assert.equal(d.diagnostics.candidates,6)
  assert.equal(d.diagnostics.outsideProject,2)
  assert.equal(d.diagnostics.missingDirectory,1)
  assert.equal(d.coverage.matched,3)
  assert.equal(d.coverage.current,0)
  assert.match(raw,/--latest/)
  assert.equal(existsSync(join(home,"ruve-lens")),false)
  const filtered = JSON.parse(run("--latest","--agent","copilot-cli","--format","json"))
  assert.equal(filtered.window.through,"2024-02-03")
  assert.equal(filtered.coverage.current,1)
  const out = join(home,"report.html")
  run("--latest","--no-open","--output",out)
  const report = readFileSync(out,"utf8")
  assert.match(report,/3 of 3 sessions complete/)
  assert.doesNotMatch(report,/PRIVATE_SENTINEL|lens-home-/)
  assert.throws(()=>run("--latest","--as-of","2026-04-30"),/instead of --as-of/)
})

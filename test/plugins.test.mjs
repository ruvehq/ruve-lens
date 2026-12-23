import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync, readdirSync } from "node:fs"

const read = path=>readFileSync(path,"utf8")
const json = path=>JSON.parse(read(path))

test("one catalog resolves both native manifests and a manual, CLI-only skill",()=>{
  const catalog=json(".claude-plugin/marketplace.json")
  assert.equal(catalog.name,"ruvehq")
  assert.equal(catalog.plugins.length,1)
  const [{source,name}]=catalog.plugins
  assert.equal(source,"./plugins/ruve-lens")
  const claude=json(source+"/.claude-plugin/plugin.json")
  const {$schema,...copilot}=json(source+"/plugin.json")
  assert.equal($schema,"https://agent-plugins.org/schemas/1.0.0/plugin.schema.json")
  assert.deepEqual(copilot,claude)
  assert.equal(name,claude.name)
  assert.deepEqual(Object.keys(claude).sort(),["author","description","license","name","version"])
  assert.deepEqual(readdirSync(source).sort(),[".claude-plugin","plugin.json","skills"])
  assert.deepEqual(readdirSync(source+"/skills"),["lens-report"])
  const skill=read(source+"/skills/lens-report/SKILL.md")
  assert.match(skill,/^name: lens-report$/m)
  assert.match(skill,/^disable-model-invocation: true$/m)
  assert.match(skill,/^user-invocable: true$/m)
  assert.deepEqual([...skill.matchAll(/```sh\r?\n([\s\S]*?)\r?\n```/g)].map(m=>m[1]),["node '<absolute-path-to-scripts/report.mjs>'"])
  assert.doesNotMatch(skill,/!\x60|\$ARGUMENTS|allowed-tools:|npx|curl|wget/)
})

import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, dirname } from "node:path"
import { spawnSync } from "node:child_process"
import { pathToFileURL } from "node:url"

const plugin = "plugins/ruve-lens"
const scripts = "skills/lens-report/scripts"
test("bundled plugin matches compiled npm runtime",()=>{
  const root = join(plugin,scripts)
  const files = json("package.json").files.filter(p=>p.startsWith("dist/"))
  assert.deepEqual(readdirSync(join(root,"runtime")).sort(), files.map(p=>p.slice(5)).sort())
  for (const f of files) assert.equal(read(join(root,"runtime",f.slice(5))),read(f).replaceAll("\r\n","\n"),"Run npm run plugin:sync")
  assert.deepEqual(json(join(root,"package.json")),{private:true,type:"module",version:json("package.json").version})
})

test("installed skill opens a private report outside its tree with only Node on PATH", t=>{
  const home = mkdtempSync(join(tmpdir(),"Lens fresh home "))
  t.after(()=>rmSync(home,{recursive:true,force:true}))
  const install = join(home,"plugin cache","ruve-lens")
  cpSync(plugin,install,{recursive:true})
  const cwd = join(home,"other project")
  mkdirSync(join(cwd,".git"),{recursive:true})
  const dir = join(home,".claude","projects","fixture")
  mkdirSync(dir,{recursive:true})
  writeFileSync(join(dir,"fixture.jsonl"),JSON.stringify({type:"user",cwd,sessionId:"fixture",timestamp:new Date().toISOString(),message:{content:"PRIVATE_SENTINEL"}})+"\n")
  // Intercept only the OS browser handoff. Don't launch a real browser in CI.
  const mock = join(home,"browser.cjs")
  writeFileSync(mock,`require("node:child_process").spawn = (cmd,args) => {
    require("node:fs").writeFileSync("opened",args.at(-1))
    return {on(){},unref(){}}
  }`)
  const entry = join(install,scripts,"report.mjs")
  function run(args) {
    const windows = process.platform === "win32"
    const command = windows ? join(process.env.SystemRoot,"System32","WindowsPowerShell","v1.0","powershell.exe") : process.execPath
    const argv = windows ? ["-NoProfile","-NonInteractive","-Command",
      "node --require $env:LENS_MOCK $env:LENS_ENTRY " + (args.length ? "--help" : "") + "; exit $LASTEXITCODE"]
      : ["--require",mock,entry,...args]
    return spawnSync(command,argv,{cwd,encoding:"utf8",
      env:{HOME:home,USERPROFILE:home,LOCALAPPDATA:home,XDG_DATA_HOME:home,
        LENS_ENTRY:entry,LENS_MOCK:mock,PATHEXT:process.env.PATHEXT,SystemRoot:process.env.SystemRoot,PATH:dirname(process.execPath)}})
  }
  assert.equal(run(["--help"]).status,1)
  const result=run([])
  assert.equal(result.status,0,result.stderr)
  assert.equal(result.stdout+result.stderr,"")
  const base=process.platform==="darwin"?join(home,"Library","Application Support"):home
  const reports=join(base,"ruve-lens","reports")
  const [folder]=readdirSync(reports)
  const path=join(reports,folder,"index.html")
  assert.equal(read(join(cwd,"opened")),pathToFileURL(path).href)
  assert.match(read(path),/other project/)
  assert.doesNotMatch(read(path),/PRIVATE_SENTINEL/)
})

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
  assert.deepEqual([...skill.matchAll(/```sh\r?\n([\s\S]*?)\r?\n```/g)].map(m=>m[1]),["ruve-lens --quiet"])
  assert.doesNotMatch(skill,/!\x60|\$ARGUMENTS|allowed-tools:|npx|curl|wget/)
  assert.ok(skill.includes("ruvehq-ruve-lens-"+json("package.json").version+".tgz"))
})

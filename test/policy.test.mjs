import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync, readdirSync } from "node:fs"
import ts from "typescript"
import { demo } from "../dist/demo.js"
import { assess } from "../dist/assessment.js"
import { html } from "../dist/report.js"
import { rules } from "../dist/rules.js"

test("zero runtime dependencies, models, network clients or dynamic loading", () => {
  const pkg = JSON.parse(readFileSync("package.json","utf8"))
  for (const key of ["dependencies","optionalDependencies","peerDependencies","bundledDependencies","bundleDependencies"])
    assert.deepEqual(Object.keys(pkg[key] ?? {}), [])
  assert.deepEqual(Object.keys(pkg.devDependencies).sort(), ["@types/node","typescript"])
  assert.deepEqual([...pkg.files].sort(), [
    ...readdirSync("src").filter(name=>name.endsWith(".ts")).map(name=>"dist/"+name.slice(0,-3)+".js"),
    "docs/framework.md","docs/brand.md"
  ].sort())
  const allowed = new Set(["node:path","node:util","node:os","node:crypto","node:fs","node:readline"])
  for (const name of readdirSync("dist")) {
    assert.match(name, /^[\w-]+\.js$/)
    const source = ts.createSourceFile(name, readFileSync("dist/"+name,"utf8"), ts.ScriptTarget.Latest, true)
    function inspect(node) {
      if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node) && node.moduleSpecifier) {
        const spec = node.moduleSpecifier.text
        assert.ok(allowed.has(spec) || /^\.[/][\w-]+\.js$/.test(spec) ||
          (name === "open.js" && ["node:child_process","node:url"].includes(spec)), spec)
        if (spec === "./open.js") assert.equal(name, "cli.js")
      }
      assert.notEqual(node.kind, ts.SyntaxKind.ImportKeyword)
      if (ts.isIdentifier(node)) {
        assert.doesNotMatch(node.text,/^(?:fetch|XMLHttpRequest|WebSocket|EventSource|WebAssembly|Worker|require|eval|Function|getBuiltinModule|dlopen|random|randomUUID)$/)
        if (node.text === "Date" && name !== "cli.js" && ts.isNewExpression(node.parent))
          assert.equal(node.parent.arguments.length, 1)
        if (name !== "cli.js" && ts.isPropertyAccessExpression(node.parent) && node.parent.name === node) assert.notEqual(node.text,"now")
      }
      ts.forEachChild(node,inspect)
    }
    inspect(source)
  }
})

test("reports repeat byte for byte, irrespective of input order", () => {
  const input = demo()
  const first = assess(input)
  const second = assess({...input, sessions: [...input.sessions].reverse()})
  assert.equal(JSON.stringify(first), JSON.stringify(second))
  assert.equal(html(first), html(second))
  const report = html(first)
  assert.doesNotMatch(report.replaceAll(/url\(#(?:ring|inside|outside)\)/g,""), /<script|<iframe|<link |<img|https?:\/\/|url\(|@import|\[object Object\]|undefined/i)
  assert.match(report, /default-src 'none'/)
  assert.doesNotMatch(html({...first,project:'<script>alert("unsafe")</script>'}), /<script>/i)
})

test("every explanation comes from a versioned rule with fixed wording and local evidence", () => {
  const a = assess(demo())
  assert.equal(new Set(rules.map(r=>r.id)).size,rules.length)
  for (const i of a.indicators) {
    const r = rules.find(rule => rule.id === i.id)
    assert.ok(r)
    for (const key of ["condition", "limitation", "action", "classification"]) assert.equal(i[key],r[key])
    assert.equal(i.evidence.length,i.current.total)
    assert.ok(i.evidence.every(row => row.events.length && row.events.every(e => e.line > 0)))
    if (i.classification === "Inferred") {
      assert.equal(i.direction, "context")
      assert.ok(!a.priorities.includes(i.id) && !a.strengths.includes(i.id))
    }
  }
})

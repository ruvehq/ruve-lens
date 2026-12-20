import { test } from "node:test"
import assert from "node:assert/strict"
import { style } from "../dist/style.js"
import { mark } from "../dist/brand.js"
import { html } from "../dist/report.js"
import { demo } from "../dist/demo.js"
import { assess } from "../dist/assessment.js"

function luminance(hex) {
  assert.match(hex,/^#[0-9a-f]{6}$/i)
  const [r,g,b] = hex.slice(1).match(/../g).map(pair=>{
    const c = parseInt(pair,16)/255
    return c <= 0.04045 ? c/12.92 : ((c+0.055)/1.055)**2.4
  })
  return r*0.2126 + g*0.7152 + b*0.0722
}

for (const scheme of ["light","dark"]) {
  test(scheme+" report colors support text, focus and status contrast",()=>{
    const css = scheme === "light" ? style.split("@media")[0] : style
    const tokens = Object.fromEntries([...css.matchAll(/--([\w-]+):\s*([^;}]+)/g)].map(m=>[m[1],m[2]]))
    function value(key) {
      const alias = tokens[key]?.match(/^var\(--([\w-]+)\)$/)
      return alias ? value(alias[1]) : luminance(tokens[key])
    }
    function check(fg,bg,minimum=4.5) {
      const a=value(fg), b=value(bg)
      const ratio = (Math.max(a,b)+0.05)/(Math.min(a,b)+0.05)
      assert.ok(ratio>=minimum,fg+" on "+bg+" = "+ratio)
    }
    for (const surface of ["paper","bg","cool"]) {
      for (const role of ["ink","gray","action","teal","warn"]) check(role,surface)
    }
    for (const role of ["teal","opportunity","neutral-bar"]) check(role,"cool",3)
    for (const role of ["peach","white","cream"]) check(role,"charcoal")
    check("orange","charcoal",3)
    check("teal","mint")
    check("ink","week")
  })
}

test("one decorative offline Ruve mark with internal paint references only",()=>{
  const report = html(assess(demo()),true)
  assert.equal(report.split(mark).length,2)
  assert.match(mark,/aria-hidden="true"/)
  assert.doesNotMatch(mark,/href|<script|<image|<foreignObject|\son\w+=/i)
  for (const [,id] of mark.matchAll(/url\(#(\w+)\)/g)) assert.ok(mark.includes('id="'+id+'"'))
})

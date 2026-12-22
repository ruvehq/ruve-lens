import { readFileSync } from "node:fs"
import { test } from "node:test"
import assert from "node:assert/strict"
import { style } from "../dist/style.js"
import { mark } from "../dist/theme-generated.js"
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
      check("focus",surface,3)
      for (const role of ["ink","gray","action","success","decline"]) check(role,surface)
    }
    for (const role of ["success","opportunity","neutral-bar"]) check(role,"cool",3)
    for (const role of ["ruve-detail","ruve-surface","ruve-background"]) check(role,"ruve-text")
    check("ruve-accent","ruve-background")
    check("ruve-on-primary","ruve-primary")
    check("success","mint")
    check("ink","week")
  })
}

test("one decorative offline Ruve mark with no external resources",()=>{
  const report = html(assess(demo()),true)
  assert.equal(report.split(mark).length,2)
  assert.match(mark,/aria-hidden="true"/)
  assert.doesNotMatch(mark,/href|<script|<image|<foreignObject|\son\w+=/i)
  for (const [,id] of mark.matchAll(/url\(#(\w+)\)/g)) assert.ok(mark.includes('id="'+id+'"'))
})

test("HTML embeds the pinned CSS once and preserves the canonical isometric block r geometry",()=>{
  const css = readFileSync("vendor/ruve/ruve.css","utf8")
  const svg = readFileSync("vendor/ruve/mark.svg","utf8")
  const report = html(assess(demo()),true)
  assert.equal(report.split(css).length,2)
  assert.ok(report.includes(svg.slice(svg.indexOf("viewBox="),svg.indexOf("</svg>"))))
  for (const [,name] of css.matchAll(/(--ruve-[\w-]+):/g))
    assert.equal(report.split(name+":").length,2,name)
})

test("the inline mark stays garnet across themes",()=>{
  assert.match(mark, /<path fill="#A73C48"/)
  assert.doesNotMatch(style, /[^{}]*(?:brand|svg|path)[^{}]*\{[^{}]*\bfill\s*:/i)
})

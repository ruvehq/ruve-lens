import { lstatSync, readFileSync } from "node:fs"

type Source = "prs" | "runs"
type Observation = {row:number, at:number, value:number}
type Snapshot = {records:Observation[], skipped:number, duplicates:number}
export type Delivery = Partial<Record<Source, Snapshot>>

function instant(value: unknown) {
  if (typeof value !== "string" || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z$/.test(value)) return NaN
  const time = Date.parse(value)
  return Number.isFinite(time) && new Date(time).toISOString().slice(0,10) === value.slice(0,10) ? time : NaN
}

// Keep only an array position, UTC timestamp and numeric measurement.
export function normalize(source: Source, rows: unknown): Snapshot {
  if (!Array.isArray(rows)) throw new Error("Expected an array")
  const seen = new Set<number>()
  const records: Observation[] = []
  let skipped = 0, duplicates = 0
  rows.forEach((r,index) => {
    const pr = source === "prs"
    const id = pr ? r?.number : r?.databaseId
    const created = instant(r?.createdAt)
    const at = pr ? instant(r?.mergedAt) : created
    const value = pr ? (at-created)/3600000 :
      r?.conclusion === "success" ? 100 : r?.conclusion === "failure" ? 0 : NaN
    if (!Number.isSafeInteger(id) || id <= 0 || !Number.isFinite(at) || !Number.isFinite(value) || value < 0) {
      skipped++
      return
    }
    if (seen.has(id)) { duplicates++; return }
    seen.add(id)
    records.push({row:index+1, at, value})
  })
  return {records, skipped, duplicates}
}

export function snapshot(source: Source, path?: string) {
  if (path === undefined) return
  try {
    const stat = lstatSync(path)
    if (!stat.isFile() || stat.size > 16*1024*1024) throw new Error()
    return normalize(source, JSON.parse(readFileSync(path,"utf8")))
  } catch {
    throw new Error("Expected --" + source + " to name a regular JSON array file up to 16 MiB.")
  }
}

export function delivery(input: Delivery, start:number, end:number) {
  return (["prs","runs"] as const).map(source => {
    const data = input[source]
    const pr = source === "prs"
    function period(from:number, until:number) {
      const evidence = (data?.records ?? []).filter(r => r.at >= from && r.at < until)
      const values = evidence.map(r => r.value).sort((a,b)=>a-b)
      const n = values.length
      const value = !n ? null : pr ?
        (values[Math.floor((n-1)/2)] + values[Math.floor(n/2)])/2 :
        values.reduce((a,b)=>a+b,0)/n
      return {value:value === null ? null : Number(value.toFixed(2)), total:n, evidence}
    }
    const current = period(start,end)
    const previous = period(start-(end-start),start)
    const delta = current.total >= 5 && previous.total >= 5 ?
      Number((current.value! - previous.value!).toFixed(2)) : null
    const action = pr ? "Inspect the longest PRs for waiting time and split independent changes before review." :
      "Inspect failed runs for recurring jobs and reproduce the first failing check locally."
    return {source, title:pr ? "Median PR cycle time" : "Workflow success", unit:pr ? "h" : "%",
      supplied:!!data, accepted:data?.records.length ?? null, skipped:data?.skipped ?? null,
      duplicates:data?.duplicates ?? null, current, previous, delta,
      action:delta !== null && (pr ? delta > 0 : delta < 0) ? action : null}
  })
}

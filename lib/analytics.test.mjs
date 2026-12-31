import test from "node:test"
import assert from "node:assert/strict"
import {history,pageRange,points,weekOf,extremes,rolling,outlook} from "./analytics.ts"
const data=(...pairs)=>history(pairs.map(([reading_date,value])=>({reading_date,value})))
const calendar=(rows,key,anchor)=>points(rows,key,pageRange(key,anchor))
test("quarter and monthly allocations conserve usage through leap years",()=>{
  const rows=data(["2025-01-01",366],["2024-01-01",0])
  for(const key of ["month","quarter"]) {
    const values=calendar(rows,key,"2024-10-10")
    assert.equal(values.reduce((sum,r)=>sum+r.sample.total,0),366)
    assert.equal(values[0].sample.estimated,true)
  }
  assert.equal(calendar(rows,"quarter","2024-01-01")[0].sample.days,91)
  assert.equal(calendar(rows,"year","2024-01-01").at(-1).sample.estimated,false)
})
test("zero, partial periods, missing history and reset are distinct",()=>{
  const rows=data(["2026-01-01",100],["2026-02-01",100],["2026-03-01",3],["2026-03-15",45])
  const p=calendar(rows,"month","2026-03-15")
  assert.equal(p[0].sample.total,0)
  assert.equal(p[1].sample.invalid,true)
  assert.equal(p[2].sample.days,14)
  assert.equal(p[3].sample.total,null)
  assert.equal(extremes(p),null)
  assert.equal(rolling(rows,"2026-03-15",30),null)
})
test("ISO week 53 and leap day have no fabricated comparison",()=>{
  assert.deepEqual(weekOf("2021-01-01"),{year:2020,week:53})
  const w=calendar([],"week","2021-01-01").at(-1)
  assert.equal(w.previous,null)
  assert.equal(w.range.from,"2020-12-28")
  assert.equal(calendar([],"day","2024-02-29").at(-1).previous,null)
  const month=calendar([],"month","2025-12-20")
  assert.equal(month[1].previous.to,"2024-02-29")
  assert.equal(month[11].previous.to,"2024-12-31")
})
test("pages are contiguous, no duplicate day",()=>{
  assert.equal(pageRange("day","2026-03-05",-1).to,"2026-02-19")
  assert.equal(pageRange("week","2026-01-01",-1).to,"2025-09-28")
})
test("rolling window excludes the reading date and projection stops when stale",()=>{
  const rows=data(["2026-01-01",0],["2026-01-20",19],["2026-01-31",41])
  assert.equal(rolling(rows,"2026-01-31",7).average,2)
  assert.equal(outlook(rows,"2026-02-01").forecast,41)
  assert.equal(outlook(rows,"2026-02-08").forecast,null)
  assert.equal(outlook(data(["2026-01-01",0],["2026-01-31",41]),"2026-01-31").forecast,null)
})
test("monthly comparisons retain gaps and do not turn conflicts into usage",()=>{
  const rows=data(["2025-01-01",0],["2025-02-01",100],["2026-01-01",230],
    ["2026-02-01",340],["2026-02-01",341],["2026-03-01",350],["2026-04-01",400])
  const [jan,feb,mar]=calendar(rows,"month","2026-04-01")
  assert.equal(jan.reference.total,100)
  assert.equal(jan.sample.total,null)
  assert.equal(feb.sample.total,null)
  assert.equal(mar.sample.total,50)
})
test("monthly readings use a covered 90-day window when one interval spans the last 30 days",()=>{
  const rows=data(["2026-01-01",0],["2026-02-01",31],["2026-03-01",59],["2026-04-01",90])
  const result=outlook(rows,"2026-04-03")
  assert.equal(result.basis,90)
  assert.equal(result.forecast,30)
  assert.equal(outlook(rows,"2026-04-10").forecast,null)
})

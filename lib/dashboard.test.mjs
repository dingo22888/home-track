import test from 'node:test'
import assert from 'node:assert/strict'
import {trend,calendar,baseline,validRange,series,usage,compare} from './dashboard.ts'
const samples=(...values)=>series(values.map(([day,value])=>({day,value})))
const range=(from,to)=>({from,to})
test('calendar periods, leap day, quarter and previous year',()=>{
  assert.deepEqual(calendar("2024-03-15","month",-1),range("2024-02-01","2024-02-29"))
  assert.deepEqual(calendar("2026-02-03","quarter",-1),range("2025-10-01","2025-12-31"))
  assert.deepEqual(calendar("2026-12-30","year",0),range("2026-01-01","2026-12-30"))
  assert.deepEqual(baseline(calendar("2024-03-31","month",0),"month",false),range("2024-02-01","2024-02-29"))
  assert.deepEqual(baseline(calendar("2024-02-29","month",0),"month",true),range("2023-02-01","2023-02-28"))
  assert.deepEqual(baseline(range("2026-01-01","2026-01-10"),"custom",false),range("2025-12-22","2025-12-31"))
  assert(!validRange(range("2026-02-30","2026-03-01"),"2026-04-01"))
})
test('irregular observations are apportioned without extrapolation across DST',()=>{
  const data=samples(["2026-04-05",30],["2026-03-26",10])
  const a=usage(data,range("2026-03-01","2026-03-31"))
  const b=usage(data,range("2026-04-01","2026-04-30"))
  assert.equal(a.total+b.total,20)
  assert.equal(a.days,6)
  assert(a.estimated)
  assert.equal(usage(data,range("2026-05-01","2026-05-31")).total,null)
  assert.equal(compare(data,range("2026-04-01","2026-04-30"),range("2026-03-01","2026-03-31")).change,null)
})
test('different month lengths use rates and changes require a nonzero baseline',()=>{
  const jan=range("2026-01-01","2026-01-31"),feb=range("2026-02-01","2026-02-28")
  const data=n=>samples(["2026-01-01",0],["2026-02-01",n],["2026-03-01",n+56])
  assert.equal(compare(data(31),feb,jan).change,100)
  assert.equal(compare(data(0),feb,jan).change,null)
  assert(compare(data(10),range("2026-03-01","2026-03-10"),feb).high)
})
test('resets and conflicting readings never produce negative usage',()=>{
  const r=range("2026-01-01","2026-01-31")
  const data=samples(["2026-01-01",12],["2026-01-08",10],["2026-01-10",12],["2026-01-10",15])
  assert(usage(data,r).invalid)
  assert.equal(usage(data,r).total,null)
})
test('start-inclusive periods align with chart and exclude today from elapsed days',()=>{
  const data=samples(["2026-01-01",0],["2026-02-01",31],["2026-02-03",35])
  const r=range("2026-02-01","2026-02-03")
  const result=compare(data,r,range("2026-01-01","2026-01-03"),r.to)
  assert.equal(result.change,100)
  assert.deepEqual(trend(data,r),[2,2,null])
})

import {test} from "node:test"
import assert from "node:assert/strict"
import {plan,usage} from "./plan.ts"
const point = (day,value) => ({day:"2026-01-"+String(day).padStart(2,"0"),value})
const status = (rows,known=[]) => plan(rows,known,"2026-01-30").map(r=>r.status)
test("unsorted imports retain source order and reject conflicting day groups",()=>{
  assert.deepEqual(status([point(8,19),point(1,1),point(8,20),point(2,2),point(2,2)]),
    ["conflict","ready","conflict","ready","duplicate"])
})
test("existing readings cannot be replaced and replays are safe",()=>{
  assert.deepEqual(status([point(2,3),point(4,4),point(6,1),point(8,8)], [point(2,2),point(4,4),point(8,7)]),
    ["conflict","duplicate","lower","conflict"])
})
test("no guessing on uncertain, invalid or future data",()=>{
  assert.deepEqual(status([{...point(1,10),uncertain:true},point(31,2),point(10,-1),point(33,0),point(11,0.0000001)]),
    ["uncertain","invalid_date","invalid_value","invalid_date","invalid_value"])
})
test("flag both sides of an unexplained drop and block unusually large increases",()=>{
  assert.deepEqual(status([point(3,10),point(2,100)]),["inconsistent","inconsistent"])
  assert.deepEqual(status([point(3,20),point(2,2),point(1,1)]),["high","ready","ready"])
  assert.deepEqual(status([point(3,50)],[point(4,5)]),["aboveNext"])
})
test("a hundred weekly readings can be replayed without duplicates",()=>{
  const rows=Array.from({length:100},(_,i)=>({day:new Date(Date.UTC(2023,0,1+7*i)).toISOString().slice(0,10),value:i+0.125}))
  assert.ok(status(rows).every(s=>s==="ready"))
  assert.ok(status(rows,rows).every(s=>s==="duplicate"))
})
test("consumption uses actual dates and does not invent usage across replacements",()=>{
  const range = rows=>usage(rows,"2026-01-01","2026-01-31")
  assert.equal(range([point(1,2),point(8,4.5)]).consumption,2.5)
  assert.equal(range([point(1,2),point(8,1)]).error,"ambiguous_or_meter_reset")
})

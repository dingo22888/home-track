import { test } from "node:test"
import assert from "node:assert/strict"
import { assess, parseMeter, validDay } from "./reading-check.ts"

const empty = { earlier: null, previous: null, same: null, next: null }
const series = {
  ...empty,
  earlier: { day: "2026-03-26", value: 96 },
  previous: { day: "2026-03-28", value: 100 },
}

test("localized input preserves separators, zeroes and precision", () => {
  assert.equal(parseMeter("1.234,567", true), 1234.567)
  assert.equal(parseMeter("1,234.567", false), 1234.567)
  assert.equal(parseMeter("000,000", true), 0)
  assert.equal(parseMeter("0010,020", true), 10.02)
  for (const text of ["", "-1", "3.14", "1,", "1,23,4", "1e2", "NaN", "9007199254740993"]) {
    assert.equal(parseMeter(text, true), null)
  }
})
test("rejects incomplete or impossible dates", () => {
  assert.ok(validDay("2024-02-29"))
  for (const day of ["2026-02-29", "", "2026-04-31", "2026-01"]) assert.ok(!validDay(day))
})
test("first reading is a baseline", () => {
  assert.deepEqual(assess("2026-03-30", 123, empty), {delta:null, count:0, daily:null, warning:null})
})
test("spring clock change spans two calendar days", () => {
  assert.deepEqual(assess("2026-03-30", 105, series), {delta:5, count:2, daily:2.5, warning:null})
})
test("zero consumption is valid, reset requires review", () => {
  assert.equal(assess("2026-03-30", 100, series).warning, null)
  assert.equal(assess("2026-03-30", 99, series).warning, "lower")
})
test("high usage uses daily averages and a strict threshold", () => {
  assert.equal(assess("2026-03-30", 112, series).warning, null)
  assert.equal(assess("2026-03-30", 113, series).warning, "high")
  assert.equal(assess("2026-04-30", 113, series).warning, null)
})
test("backdated entries respect the next known reading", () => {
  const next = {day:"2026-04-01", value:105}
  assert.equal(assess("2026-03-30", 106, {...series, next}).warning, "aboveNext")
  assert.equal(assess("2026-03-30", 106, {...empty, next}).warning, "aboveNext")
  assert.equal(assess("2026-03-30", 105, {...series, next}).warning, null)
})

import { test } from "node:test"
import assert from "node:assert/strict"
import { orderedIds, startRound, advance, retrySkipped } from "./reading-round.ts"

test("saved order ignores removed, duplicate and foreign meters and appends new ones", () => {
  assert.deepEqual(orderedIds(["a","b","c"], ["x","b","b","a"]), ["b","a","c"])
  assert.deepEqual(orderedIds(["a"], null), ["a"])
})
test("resume skips existing readings for the selected date", () => {
  const round = startRound(["a","b"], ["a","x"])
  assert.deepEqual(round.pending, ["b"])
  assert.equal(round.total, 1)
  assert.equal(startRound(["b"], ["b"]).total, 0)
})
test("retry only skipped meters and retain all successful entries", () => {
  let round = startRound(["a","b","c","d"], [])
  for (const status of ["skipped","saved","skipped","existing"]) round = advance(round, status)
  assert.deepEqual(round.pending, [])
  round = retrySkipped(round)
  assert.equal(round.total, 2)
  assert.deepEqual(round.pending, ["a","c"])
  round = advance(advance(round, "saved"), "saved")
  assert.deepEqual(round.saved, ["b","a","c"])
  assert.deepEqual(round.existing, ["d"])
  assert.deepEqual(round.skipped, [])
  assert.equal(advance(round, "saved"), round)
})

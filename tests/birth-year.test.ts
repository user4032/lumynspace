import test from "node:test"
import assert from "node:assert/strict"
import { calendarYear, validBirthYear } from "../src/lib/birth-year"

test("birth-year validation advances at the year boundary and rejects malformed ages", () => {
  assert.equal(validBirthYear(2011, 2026), false)
  assert.equal(validBirthYear(2011, 2027), true)
  assert.equal(validBirthYear(1927, 2027), true)
  assert.equal(validBirthYear(1926, 2027), false)
  for (const year of [NaN, Infinity, 2000.5, 0, 2028]) assert.equal(validBirthYear(year, 2027), false)
  assert.equal(calendarYear(), new Date().getUTCFullYear())
})

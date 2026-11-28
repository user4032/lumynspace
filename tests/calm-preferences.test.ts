import test from "node:test"
import assert from "node:assert/strict"
import { DEFAULT_CALM, readCalmPreferences, mayPush } from "../src/lib/calm-preferences"

test("quiet hours respect midnight, timezone, DST and category preferences", () => {
  const prefs = { ...DEFAULT_CALM, quietEnabled:true, timeZone:"Europe/Kyiv" }
  assert.equal(mayPush(prefs,"messages",new Date("2026-11-04T20:00:00Z")),false)
  assert.equal(mayPush(prefs,"messages",new Date("2026-11-05T07:00:00Z")),true)
  assert.equal(mayPush(prefs,"messages",new Date("2026-07-05T06:00:00Z")),true)
  assert.equal(mayPush(DEFAULT_CALM,"light"),false)
  assert.equal(mayPush({ ...DEFAULT_CALM,replies:false },"replies"),false)
  assert.deepEqual(readCalmPreferences({ quietStart:"99:90",timeZone:"bad",focus:"false",feedTab:"other" }),DEFAULT_CALM)
  assert.equal(readCalmPreferences({ focus:true }).focus,true)
  assert.equal(DEFAULT_CALM.liveToasts,true)
  assert.equal(readCalmPreferences({ liveToasts:false }).liveToasts,false)
})

import test from "node:test"
import assert from "node:assert/strict"
import { buildChatTimeline, describeChatDay } from "../src/lib/chat-dates"

test("chat dates use calendar days at Kyiv midnight, not elapsed 24-hour intervals", () => {
  const now = Date.parse("2026-11-05T22:05:00Z")
  assert.equal(describeChatDay("2026-11-05T21:59:59Z", now)?.relative, "yesterday")
  assert.equal(describeChatDay("2026-11-05T22:00:00Z", now)?.relative, "today")
  assert.equal(describeChatDay("2026-11-03T15:00:00Z", now)?.relative, null)
  assert.equal(describeChatDay("2026-11-07T12:00:00Z", now)?.relative, null)
  assert.equal(describeChatDay("invalid", now), null)
  const beforeMidnight = Date.parse("2026-11-05T21:59:00Z")
  assert.equal(describeChatDay("2026-11-05T20:00:00Z", beforeMidnight)?.relative, "today")
  assert.equal(describeChatDay("2026-11-05T20:00:00Z", now)?.relative, "yesterday")
})

test("chat date labels handle DST, year boundaries, localized months and stable server output", () => {
  const afterSpringChange = Date.parse("2026-03-29T21:30:00Z")
  assert.equal(describeChatDay("2026-03-28T22:30:00Z", afterSpringChange)?.relative, "yesterday")
  const afterAutumnChange = Date.parse("2026-10-25T22:30:00Z")
  assert.equal(describeChatDay("2026-10-24T21:30:00Z", afterAutumnChange)?.relative, "yesterday")
  const newYear = Date.parse("2026-12-31T22:05:00Z")
  assert.equal(describeChatDay("2026-12-31T21:30:00Z", newYear)?.relative, "yesterday")
  assert.ok(describeChatDay("2025-02-03T12:00:00Z", newYear)?.label.includes("2025"))
  const now = Date.parse("2026-11-05T12:00:00Z")
  assert.equal(describeChatDay("2026-11-02T12:00:00Z", now, "uk")?.label, "2 листопада")
  assert.equal(describeChatDay("2026-11-02T12:00:00Z", now, "en")?.label, "November 2")
  assert.match(describeChatDay("2026-11-02T12:00:00Z", now, "fi")!.label, /marraskuuta/)
  assert.equal(describeChatDay("2026-11-05T12:00:00Z", 0)?.relative, null)
  assert.ok(describeChatDay("2026-11-05T12:00:00Z", 0)?.label.includes("2026"))
})

test("a multi-day conversation gets one heading per day and author groups stop at midnight", () => {
  const messages = [
    { id: "a", senderId: "one", createdAt: "2026-11-03T12:00:00Z" },
    { id: "b", senderId: "one", createdAt: "2026-11-03T12:01:00Z" },
    { id: "c", senderId: "one", createdAt: "2026-11-04T21:59:59Z" },
    { id: "d", senderId: "one", createdAt: "2026-11-04T22:00:00Z" },
    { id: "e", senderId: "two", createdAt: "2026-11-04T22:00:01Z" },
  ]
  const rows = buildChatTimeline(messages, Date.parse("2026-11-05T12:00:00Z"))
  assert.deepEqual(rows.filter(row => row.startsDay).map(row => [row.message.id, row.day?.key, row.day?.relative]), [["a", "2026-11-03", null], ["c", "2026-11-04", "yesterday"], ["d", "2026-11-05", "today"]])
  assert.deepEqual(rows.map(row => row.grouped), [false, true, false, false, false])
  assert.deepEqual(buildChatTimeline([], Date.now()), [])
})

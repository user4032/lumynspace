import test from "node:test"
import assert from "node:assert/strict"
import { mergeChatMessages, validChatCursor } from "../src/lib/chat-history"

test("history cursors reject filter injection and merged pages retain one authoritative row per ID", () => {
  const id = "00000000-0000-4000-8000-000000000001"
  assert.equal(validChatCursor({ id, at: "2026-11-22T12:00:00.123456+00:00" }), true)
  assert.equal(validChatCursor({ id: `${id}),id.neq.x`, at: "2026-11-22T12:00:00Z" }), false)
  assert.equal(validChatCursor({ id, at: "2026-11-22T12:00:00Z,or(id.neq.x)" }), false)
  const message = (id: string, createdAt: string, content = id) => ({ id, createdAt, content, senderId: "fixture" })
  const current = [message("middle", "2026-01-01T12:00:00.123456Z"), message("end", "2026-01-01T12:01:00Z")]
  const page = [message("start", "2026-01-01T11:00:00Z"), message("middle", "2026-01-01T12:00:00.123456Z", "edited")]
  const merged = mergeChatMessages(current, page)
  assert.deepEqual(merged.map(m => m.id), ["start", "middle", "end"])
  assert.equal(merged[1].content, "edited")
  assert.equal(current.length, 2)
  assert.deepEqual(mergeChatMessages(merged, page), merged, "repeated pages do not duplicate messages")
})

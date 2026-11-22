import test from "node:test"
import assert from "node:assert/strict"
import { chatSearchDateRange, chatSearchPreview, escapedChatSearch, validChatSearch } from "../src/lib/chat-message-tools"

test("chat search treats wildcard characters as literal text", () => {
  assert.equal(escapedChatSearch("100% literal_under_score\\file"), "100\\% literal\\_under\\_score\\\\file")
  assert.equal(escapedChatSearch("Привіт, Lumyn"), "Привіт, Lumyn")
  assert.equal(chatSearchPreview("Earlier-proof 100% literal_under_score"), "Earlier-proof 100% literal_under_score")
  assert.equal(chatSearchPreview("**Важливо**: file_name ||секрет||"), "Важливо: file_name [прихований текст]")
})

test("chat search rejects malformed cursors, invalid dates and reversed ranges", () => {
  const base = { query: "Привіт", kind: "all" as const }
  assert.ok(validChatSearch(base))
  assert.ok(validChatSearch({ ...base, cursor: { id: "10000000-0000-4000-8000-000000000001", at: "2026-11-22T01:00:00+00:00" } }))
  for (const value of [
    { ...base, query: "x".repeat(201) },
    { ...base, kind: "unsafe" },
    { ...base, from: "2026-99-99T99:00:00Z" },
    { ...base, from: "2026-11-23T00:00:00Z", until: "2026-11-22T00:00:00Z" },
    { ...base, cursor: { id: "id),conversation_id.neq.anything", at: "2026-11-22T00:00:00Z" } },
    { ...base, cursor: { id: "10000000-0000-4000-8000-000000000001", at: "2026-11-22T00:00:00Z),id.neq.anything" } },
  ]) assert.equal(validChatSearch(value as typeof base), false)
})

test("date filters include the chosen end day and refuse malformed input", () => {
  const range = chatSearchDateRange("2026-11-21", "2026-11-22")
  assert.equal(new Date(range.from!).getDate(), 21)
  assert.equal(new Date(range.until!).getDate(), 23)
  assert.deepEqual(chatSearchDateRange("", ""), {})
  assert.throws(() => chatSearchDateRange("2026-11-24", "2026-11-22"))
  assert.throws(() => chatSearchDateRange("not-a-date", "2026-11-22"))
})

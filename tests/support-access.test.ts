import test from "node:test"
import assert from "node:assert/strict"
import { createSupportToken, parseSupportCookie, verifySupportToken, withSupportAccessEntry } from "../src/lib/support-access"

const id = "12345678-1234-4123-8123-123456789abc"
const key = "test-support-key"

test("signed support capability expires and only works for its ticket and requester", () => {
  const token = createSupportToken(id, " Person@Example.COM ", key, 1000)
  assert.equal(verifySupportToken(token, id, "person@example.com", key, 999), true)
  assert.equal(verifySupportToken(token, id, "person@example.com", key, 1000), false)
  assert.equal(verifySupportToken(token, id, "person@example.com", "other-key", 999), false)
  assert.equal(verifySupportToken(token, id, "other@example.com", key, 999), false)
  assert.equal(verifySupportToken(token, "22345678-1234-4123-8123-123456789abc", "person@example.com", key, 999), false)
  assert.equal(verifySupportToken("not.a.token", id, "person@example.com", key, 999), false)
})

test("support cookie keeps recent tickets without duplicates and ignores junk", () => {
  const first = { id, token: "aaa" }
  const second = { id: "22345678-1234-4123-8123-123456789abc", token: "bbb" }
  const saved = withSupportAccessEntry(undefined, first)
  assert.deepEqual(parseSupportCookie(saved), [first])
  assert.deepEqual(parseSupportCookie(withSupportAccessEntry(saved, first)), [first])
  assert.deepEqual(parseSupportCookie(withSupportAccessEntry(saved, second)), [second, first])
  assert.deepEqual(parseSupportCookie("not json"), [])
  assert.deepEqual(parseSupportCookie(JSON.stringify([{ id: "bad", token: 1 }, null])), [])
  assert.deepEqual(parseSupportCookie("x".repeat(5000)), [])
})

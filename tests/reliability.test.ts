import test from "node:test"
import assert from "node:assert/strict"
import { draftKey, readDeviceDraft, writeDeviceDraft, removeDeviceDraft, removeDeviceDraftIfUnchanged } from "../src/lib/device-drafts"
import { RequestGeneration } from "../src/lib/request-generation"
import { requestFingerprint, validPostDraft } from "../src/lib/post-request"
import { feedErrorMessage } from "../src/lib/feed-error"

const valid = (value: unknown): value is { text: string } => !!value && typeof (value as { text?: unknown }).text === "string"
const storage = () => {
  const entries = new Map<string, string>()
  return { getItem: (key: string) => entries.get(key) ?? null, setItem: (key: string, value: string) => { entries.set(key, value) }, removeItem: (key: string) => { entries.delete(key) } }
}
test("plain PostgREST errors produce useful messages without leaking database details", () => {
  assert.match(feedErrorMessage({ code: "25006", message: "cannot execute INSERT in lumyn_private.write_limits" }), /тимчасово недоступний/)
  assert.match(feedErrorMessage({ code: "42501", message: "mfa_required" }), /увійти знову/)
  assert.match(feedErrorMessage({ code: "P0001", message: "rate_limit_exceeded" }), /Забагато запитів/)
  assert.match(feedErrorMessage(new TypeError("Failed to fetch")), /інтернет/)
  assert.ok(!feedErrorMessage({ code: "XX000", message: "private data" }).includes("private data"))
})
test("draft recovery survives a new editor and isolates users and contexts", () => {
  const store = storage()
  assert.equal(writeDeviceDraft(store, "alice", "update:1", { text: "unsent" }, "revision-1"), true)
  assert.deepEqual(readDeviceDraft(store, "alice", "update:1", valid)?.value, { text: "unsent" })
  assert.equal(readDeviceDraft(store, "alice", "update:1", valid)?.baseline, "revision-1")
  assert.equal(readDeviceDraft(store, "bob", "update:1", valid), null)
  assert.equal(readDeviceDraft(store, "alice", "update:2", valid), null)
  assert.notEqual(draftKey("a:b", "c"), draftKey("a", "b:c"))
  removeDeviceDraft(store, "alice", "update:1")
  assert.equal(readDeviceDraft(store, "alice", "update:1", valid), null)
})
test("drafts reject corruption and expiration, and storage failure remains recoverable", () => {
  const store = storage()
  store.setItem(draftKey("alice", "new"), "invalid JSON")
  assert.equal(readDeviceDraft(store, "alice", "new", valid), null)
  writeDeviceDraft(store, "alice", "new", { text: "private" }, null)
  assert.equal(readDeviceDraft(store, "alice", "new", valid, Date.now() + 31 * 86400000), null)
  assert.equal(writeDeviceDraft({ ...store, setItem() { throw new Error("quota") } }, "alice", "new", { text: "still in editor" }, null), false)
})
test("a late successful request cannot erase a newer draft after navigation", () => {
  const store = storage()
  const submitted = { text: "first" }
  writeDeviceDraft(store, "alice", "post", submitted, null)
  writeDeviceDraft(store, "alice", "post", { text: "new text after returning" }, null)
  assert.equal(removeDeviceDraftIfUnchanged(store, "alice", "post", submitted), false)
  assert.equal(readDeviceDraft(store, "alice", "post", valid)?.value.text, "new text after returning")
  assert.equal(removeDeviceDraftIfUnchanged(store, "alice", "post", { text: "new text after returning" }), true)
  assert.equal(readDeviceDraft(store, "alice", "post", valid), null)
})
test("delayed old feed responses cannot replace a reset or unlock its pagination", async () => {
  const gate = new RequestGeneration()
  let resolveOld!: () => void
  const delayed = new Promise<void>(resolve => { resolveOld = resolve })
  const old = gate.begin()!
  const accepted: string[] = []
  const oldResult = delayed.then(() => { if (gate.current(old)) accepted.push("old"); gate.finish(old) })
  const latest = gate.begin(true)!
  resolveOld()
  await oldResult
  assert.equal(gate.begin(), null)
  if (gate.current(latest)) accepted.push("latest")
  gate.finish(latest)
  assert.deepEqual(accepted, ["latest"])
  assert.notEqual(gate.begin(), null)
  gate.invalidate(true)
  assert.equal(gate.current(latest), false)
  assert.equal(gate.begin(), null)
  assert.notEqual(gate.begin(true), null)
})
test("retry identity compares JSONB property order and is preserved in device drafts", () => {
  assert.equal(requestFingerprint({ media: [{ type: "code", code: "x", lang: "js" }], content: "hello" }), requestFingerprint({ content: "hello", media: [{ lang: "js", code: "x", type: "code" }] }))
  const draft = { text: "hello", image: null, code: null, poll: null, mode: "permanent", audience: "public", circleId: null, imageMeta: null, request: { id: "00000000-0000-4000-8000-000000000001", signature: "same request" } }
  assert.equal(validPostDraft(draft), true)
  const store = storage()
  writeDeviceDraft(store, "alice", "post", draft, null)
  assert.deepEqual(readDeviceDraft(store, "alice", "post", validPostDraft)?.value.request, draft.request)
  assert.equal(validPostDraft({ ...draft, poll: [null] }), false)
})

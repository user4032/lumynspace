import test from "node:test"
import assert from "node:assert/strict"
import { JSDOM } from "jsdom"
import { publicationDeviceDrafts, postDraftContext } from "../src/lib/publication-device-drafts.ts"
import { writeDeviceDraft, removeDeviceDraftIfUnchanged } from "../src/lib/device-drafts.ts"

test("publication center isolates owners and excludes unrelated, corrupt and expired drafts", () => {
  const dom = new JSDOM("", { url: "https://lumyn.test" }), storage = dom.window.localStorage
  const value = { text: "Draft", image: null, code: null, poll: null, mode: "permanent", audience: "public", circleId: null, imageMeta: null }
  try {
    writeDeviceDraft(storage, "alice", "post:home::", value, null)
    writeDeviceDraft(storage, "bob", "post:home::", { ...value, text: "Private" }, null)
    writeDeviceDraft(storage, "alice", "chat:secret", { text: "Secret" }, null)
    writeDeviceDraft(storage, "alice", "post:home::bad", value, null)
    writeDeviceDraft(storage, "alice", "project:new", { title: "Project", description: "", demo_url: "", repository_url: "" }, null)
    storage.setItem("lumyn:draft:v1:alice:post%3Ahome%3A%3A%3Abad", "corrupt")
    const rows = publicationDeviceDrafts(storage, "alice")
    assert.deepEqual(rows.map(row => row.kind).sort(), ["Допис", "Проєкт"])
    assert.ok(rows.every(row => row.title !== "Private" && row.title !== "Secret"))
    assert.equal(removeDeviceDraftIfUnchanged(storage, "alice", "post:home::", { ...value, text: "Older value" }), false)
    const key = "lumyn:draft:v1:alice:post%3Ahome%3A%3A"
    const expired = JSON.parse(storage.getItem(key))
    storage.setItem(key, JSON.stringify({ ...expired, savedAt: Date.now() - 31 * 86400000 }))
    assert.equal(publicationDeviceDrafts(storage, "alice").length, 1)
    assert.equal(postDraftContext("post:home::")?.communityId, null)
    assert.equal(postDraftContext("post:home:javascript:bad"), null)
    assert.equal(postDraftContext("post:new:not-a-uuid"), null)
  } finally { dom.window.close() }
})

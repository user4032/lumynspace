import test from "node:test"
import assert from "node:assert/strict"
import { processDeletionJob } from "../scripts/lib/account-deletion.mjs"

function fixture() {
  const files = [{ bucket_id: "post-media", name: "user/post.jpg" }, { bucket_id: "chat-files", name: "chat/user/file.pdf" }]
  const calls = []
  const state = { failBucket: "", failAuth: false, renewals: 0, loseLeaseAt: Infinity }
  const client = {
    async rpc(name) {
      calls.push(name)
      if (name === "renew_account_deletion") return { data: ++state.renewals < state.loseLeaseAt, error: null }
      return { data: [...files], error: null }
    },
    storage: { from(bucket) { return { async remove(paths) {
      calls.push(`remove:${bucket}`)
      if (state.failBucket === bucket) return { error: { message: "private upstream detail" } }
      for (let i = files.length - 1; i >= 0; i--) if (files[i].bucket_id === bucket && paths.includes(files[i].name)) files.splice(i, 1)
      return { error: null }
    } } } },
    auth: { admin: { async deleteUser() {
      assert.equal(files.length, 0, "Auth must survive until every bucket is empty")
      calls.push("deleteUser")
      return { error: state.failAuth ? { status: 500 } : null }
    } } },
  }
  return { client, state, calls, files }
}
const job = { job_id: "job", user_id: "user", lease: "lease" }
test("partial Storage failure keeps Auth and resumes remaining buckets on retry", async () => {
  const f = fixture()
  f.state.failBucket = "chat-files"
  assert.equal(await processDeletionJob(f.client, job), "file_removal_failed")
  assert.equal(f.calls.includes("deleteUser"), false)
  assert.equal(f.files.length, 1)
  f.state.failBucket = ""
  assert.equal(await processDeletionJob(f.client, job), null)
  assert.equal(f.files.length, 0)
  assert.equal(f.calls.filter(x => x === "deleteUser").length, 1)
})
test("Auth failure can retry after Storage has already been removed", async () => {
  const f = fixture()
  f.state.failAuth = true
  assert.equal(await processDeletionJob(f.client, job), "auth_removal_failed")
  f.state.failAuth = false
  assert.equal(await processDeletionJob(f.client, job), null)
})
test("lost lease before Auth deletion prevents the irreversible step", async () => {
  const f = fixture()
  f.state.loseLeaseAt = 3
  assert.equal(await processDeletionJob(f.client, job), "lease_lost")
  assert.equal(f.calls.includes("deleteUser"), false)
})

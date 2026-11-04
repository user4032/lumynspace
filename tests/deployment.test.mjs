import test from "node:test"
import assert from "node:assert/strict"
import { verifyActionContinuity } from "../scripts/verify-action-continuity.mjs"

const manifest = () => ({ encryptionKey: "fake-test-key", node: { "save-id": { exportedName: "saveUpdate" }, "delete-id": { exportedName: "deleteUpdate" } } })
test("deployment requires unchanged article actions to keep their identity", () => {
  verifyActionContinuity(manifest(), manifest())
  const changed = manifest()
  changed.node["new-save-id"] = changed.node["save-id"]
  delete changed.node["save-id"]
  assert.throws(() => verifyActionContinuity(manifest(), changed), /saveUpdate changed/)
})
test("deployment refuses missing actions and secret drift without exposing secrets", () => {
  const changed = manifest()
  changed.encryptionKey = "other-fake-test-key"
  assert.throws(() => verifyActionContinuity(manifest(), changed), error => error.message.includes("encryption key changed") && !error.message.includes("fake-test-key"))
  const missing = manifest()
  delete missing.node["delete-id"]
  assert.throws(() => verifyActionContinuity(manifest(), missing), /deleteUpdate action missing/)
})

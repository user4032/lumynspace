import assert from "node:assert/strict"
import test from "node:test"
import { assuranceDecision, safeReturnPath } from "../src/lib/auth-assurance"
import { protectedPostMediaUrl, validPostMediaPath } from "../src/lib/media-path"

test("optional MFA accepts unenrolled accounts and verified second factors", () => {
  assert.equal(assuranceDecision({ currentLevel: "aal1", nextLevel: "aal1" }, null), "allowed")
  assert.equal(assuranceDecision({ currentLevel: "aal2", nextLevel: "aal2" }, null), "allowed")
  assert.equal(assuranceDecision({ currentLevel: "aal1", nextLevel: "aal2" }, null), "mfa")
})
test("MFA failures, missing and unknown assurance never grant access", () => {
  for (const data of [null, { currentLevel: null, nextLevel: "aal2" }, { currentLevel: "unknown", nextLevel: "aal1" }]) assert.equal(assuranceDecision(data, null), "error")
  assert.equal(assuranceDecision({ currentLevel: "aal1", nextLevel: "aal1" }, new Error("network")), "error")
})
test("return URLs stay on the app origin", () => {
  for (const value of ["https://evil.test", "//evil.test", "/\\evil.test", "/%5cevil.test", "/%2f%2fevil.test", "/\nfoo", "/%invalid"]) assert.equal(safeReturnPath(value), "/")
  assert.equal(safeReturnPath("/settings?tab=privacy#twofa"), "/settings?tab=privacy#twofa")
})
test("protected media normalizes only this project's valid paths", () => {
  const uid = "00000000-0000-4000-8000-000000000001"
  const original = `https://test.supabase.co/storage/v1/object/public/post-media/${uid}/file.jpg`
  assert.equal(protectedPostMediaUrl(original, "https://test.supabase.co"), `/api/media/post-media/${uid}/file.jpg`)
  assert.equal(protectedPostMediaUrl(original, "https://other.supabase.co"), original)
  assert.equal(protectedPostMediaUrl(original, "https://test.supabase.co", false), original)
  assert.equal(validPostMediaPath([uid, "../secret"]), false)
  assert.equal(validPostMediaPath([uid, "file.svg", "extra"]), false)
})

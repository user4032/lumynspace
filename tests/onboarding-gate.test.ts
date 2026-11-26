import assert from "node:assert/strict"
import test from "node:test"
import {
  INVITE_INVALID_MESSAGE,
  INVITE_REQUIRED_MESSAGE,
  canAdvanceInvite,
  inviteStepError,
  normalizeInviteCode,
  onboardingGuardRedirect,
  signupReturnPath,
  type InviteCheck,
} from "../src/lib/onboarding"

const check = (status: InviteCheck["status"], code = "ABCD-EFGH", error?: string): InviteCheck => ({ code, status, error })

test("invite codes normalize to the canonical XXXX-XXXX shape", () => {
  assert.equal(normalizeInviteCode(" abcd efgh "), "ABCD-EFGH")
  assert.equal(normalizeInviteCode("lumn-2026"), "LUMN-2026")
  assert.equal(normalizeInviteCode("ABCDEFGH"), "ABCD-EFGH")
  assert.equal(normalizeInviteCode("ab!cd"), "ABCD")
})

test("invite step blocks empty-required, malformed, stale and invalid codes", () => {
  const gate = (code: string, inviteRequired: boolean, inviteCheck: InviteCheck) => ({
    code, inviteRequired, check: inviteCheck,
  })
  assert.equal(canAdvanceInvite(gate("", true, check("valid", ""))), false)
  assert.equal(inviteStepError(gate("", true, check("valid", ""))), INVITE_REQUIRED_MESSAGE)
  assert.equal(canAdvanceInvite(gate("", false, check("idle", ""))), true)
  assert.equal(inviteStepError(gate("", false, check("idle", ""))), null)

  assert.equal(canAdvanceInvite(gate("abcde", false, check("valid", "abcde"))), false)
  assert.match(inviteStepError(gate("abcde", false, check("valid", "abcde")))!, /XXXX-XXXX/)

  assert.equal(canAdvanceInvite(gate("ABCD-EFGH", true, check("checking"))), false)
  assert.equal(canAdvanceInvite(gate("ABCD-EFGH", true, check("valid", "OTHER-CODE"))), false)
  assert.equal(canAdvanceInvite(gate("ABCD-EFGH", true, check("invalid"))), false)
  assert.equal(inviteStepError(gate("ABCD-EFGH", true, check("invalid"))), INVITE_INVALID_MESSAGE)
  assert.equal(inviteStepError(gate("ABCD-EFGH", true, check("invalid", "ABCD-EFGH", "RPC unavailable"))), "RPC unavailable")
  assert.equal(canAdvanceInvite(gate("ABCD-EFGH", true, check("valid"))), true)
})

test("signup redirects default to onboarding but keep explicit paths", () => {
  for (const value of [null, undefined, "", "/", "https://evil.test", "//evil.test"]) {
    assert.equal(signupReturnPath(value), "/onboarding")
  }
  assert.equal(signupReturnPath("/settings?tab=privacy#twofa"), "/settings?tab=privacy#twofa")
  assert.equal(signupReturnPath("/auth/reset"), "/auth/reset")
})

test("proxy guard only allows onboarding-adjacent routes until the profile is onboarded", () => {
  const pending = { onboardedAt: null, username: "alice" }
  const done = { onboardedAt: "2026-01-01T00:00:00Z", username: "alice" }
  for (const path of ["/", "/settings", "/post/123", "/terms", "/admin/users"]) {
    assert.equal(onboardingGuardRedirect(path, pending), "/onboarding")
    assert.equal(onboardingGuardRedirect(path, done), null)
  }
  for (const path of ["/onboarding", "/onboarding/", "/login", "/welcome", "/auth", "/auth/callback?code=x", "/api/health", "/_next/static/chunk.js", "/favicon.ico", "/avatar.png"]) {
    assert.equal(onboardingGuardRedirect(path, pending), null)
  }
  assert.equal(onboardingGuardRedirect("/onboarding", null), null)
  assert.equal(onboardingGuardRedirect("/onboarding", done), "/alice")
  assert.equal(onboardingGuardRedirect("/onboarding", { onboardedAt: done.onboardedAt, username: null }), "/")
})

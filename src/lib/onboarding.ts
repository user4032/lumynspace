import { safeReturnPath } from "./auth-assurance"

export const INVITE_CODE_RE = /^[A-Z0-9]{4}-[A-Z0-9]{4}$/

export const INVITE_REQUIRED_MESSAGE = "Потрібен інвайт-код"
export const INVITE_INVALID_MESSAGE = "Інвайт недійсний або вже використаний"
export const INVITE_FORMAT_MESSAGE = "Інвайт має формат XXXX-XXXX"

export type OnboardingField = "username" | "birthYear" | "inviteCode" | null

export type InviteCheckStatus = "idle" | "checking" | "valid" | "invalid"
export type InviteCheck = { code: string; status: InviteCheckStatus; error?: string }

export function normalizeInviteCode(raw: string): string {
  const clean = String(raw ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8)
  return clean.length > 4 ? `${clean.slice(0, 4)}-${clean.slice(4)}` : clean
}

export function canAdvanceInvite(input: {
  code: string
  inviteRequired: boolean
  check: InviteCheck
}): boolean {
  const code = normalizeInviteCode(input.code)
  if (!code) return !input.inviteRequired
  return INVITE_CODE_RE.test(code) && input.check.code === code && input.check.status === "valid"
}

export function inviteStepError(input: {
  code: string
  inviteRequired: boolean
  check: InviteCheck
}): string | null {
  const code = normalizeInviteCode(input.code)
  if (!code) return input.inviteRequired ? INVITE_REQUIRED_MESSAGE : null
  if (!INVITE_CODE_RE.test(code)) return INVITE_FORMAT_MESSAGE
  if (input.check.code !== code) return null
  if (input.check.status === "invalid") return input.check.error ?? INVITE_INVALID_MESSAGE
  return null
}

/** New accounts must see onboarding; an explicit deeper return path is still honoured. */
export function signupReturnPath(value: string | null | undefined): string {
  const path = safeReturnPath(value, "/")
  return path === "/" ? "/onboarding" : path
}

export type OnboardingProfile = { onboardedAt: string | null; username?: string | null } | null

function guardPath(pathname: string) {
  return pathname.replace(/\/+$/, "") || "/"
}

export function isPublicAssetOrApi(pathname: string): boolean {
  const path = guardPath(pathname)
  if (path.startsWith("/_next/") || path === "/api" || path.startsWith("/api/")) return true
  if (/^\/(?:favicon\.ico|robots\.txt|sitemap\.xml|manifest\.webmanifest|sw\.js)$/.test(path)) return true
  return /\.[a-z0-9]+$/i.test(path)
}

export function isOnboardingExitPath(pathname: string): boolean {
  const path = guardPath(pathname)
  return path === "/login" || path === "/welcome" || path === "/auth" || path.startsWith("/auth/")
}

/**
 * Authoritative route decision for a signed-in account. A null result means the
 * request may continue. Database errors are handled by the caller as unknown.
 */
export function onboardingGuardRedirect(pathname: string, profile: OnboardingProfile): string | null {
  const path = guardPath(pathname)
  if (isPublicAssetOrApi(path) || isOnboardingExitPath(path)) return null

  const onboarded = Boolean(profile?.onboardedAt)
  if (path === "/onboarding") {
    if (!onboarded) return null
    const username = profile?.username?.trim()
    return username ? `/${username}` : "/"
  }
  return onboarded ? null : "/onboarding"
}

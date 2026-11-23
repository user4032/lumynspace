import { createHash, createHmac, timingSafeEqual } from "node:crypto"
import { SUPPORT_ID } from "./support-inbox"

export const SUPPORT_COOKIE = "lumyn_support_access"
export const SUPPORT_ACCESS_MAX_AGE = 90 * 24 * 3600

export type SupportAccessEntry = { id: string; token: string }

const digest = (value: string) => createHash("sha256").update(value).digest("hex")

export function supportEmailHash(email: string) {
  return digest(email.trim().toLowerCase())
}

export function getSupportAccessKey() {
  const configured = process.env.NEXT_SERVER_ACTIONS_ENCRYPTION_KEY?.trim() || process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  if (configured) return configured
  if (process.env.NODE_ENV === "production") throw new Error("support_access_key_unavailable")
  return "lumyn-support-access-dev-v1"
}

export function createSupportToken(ticketId: string, email: string, key: string, expiresAt = Date.now() + SUPPORT_ACCESS_MAX_AGE * 1000) {
  const payload = `${ticketId}.${supportEmailHash(email)}.${expiresAt}`
  const signature = createHmac("sha256", key).update(payload).digest("base64url")
  return `${Buffer.from(payload).toString("base64url")}.${signature}`
}

export function verifySupportToken(token: string, ticketId: string, email: string, key: string, now = Date.now()) {
  if (typeof token !== "string" || !SUPPORT_ID.test(ticketId)) return false
  const parts = token.split(".")
  if (parts.length !== 2 || !/^[\w-]+$/.test(parts[0]) || !/^[\w-]+$/.test(parts[1])) return false
  const payload = Buffer.from(parts[0], "base64url").toString("utf8")
  const expected = createHmac("sha256", key).update(payload).digest("base64url")
  const received = Buffer.from(parts[1])
  const calculated = Buffer.from(expected)
  if (received.length !== calculated.length || !timingSafeEqual(received, calculated)) return false
  const [id, emailHash, rawExpires] = payload.split(".")
  if (id !== ticketId || emailHash !== supportEmailHash(email)) return false
  const expiresAt = Number(rawExpires)
  return Number.isSafeInteger(expiresAt) && expiresAt > now
}

export function parseSupportCookie(value: string | undefined): SupportAccessEntry[] {
  if (!value || value.length > 4096) return []
  try {
    const parsed: unknown = JSON.parse(value)
    if (!Array.isArray(parsed)) return []
    return parsed.filter((entry): entry is SupportAccessEntry => Boolean(entry && typeof entry === "object"
      && typeof (entry as SupportAccessEntry).id === "string" && SUPPORT_ID.test((entry as SupportAccessEntry).id)
      && typeof (entry as SupportAccessEntry).token === "string" && (entry as SupportAccessEntry).token.length <= 512)).slice(0, 8)
  } catch { return [] }
}

export function withSupportAccessEntry(value: string | undefined, entry: SupportAccessEntry) {
  return JSON.stringify([entry, ...parseSupportCookie(value).filter(item => item.id !== entry.id)].slice(0, 8))
}

export function supportCookieOptions() {
  return { httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/", maxAge: SUPPORT_ACCESS_MAX_AGE }
}

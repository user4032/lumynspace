import type { Post } from "@/types"

export const GLOW = {
  baseHours: 24,
  hoursPerLight: 1,
  maxHours: 72,
  permanentAt: 25,
} as const

const H = 3_600_000

export function computeExpiry(createdAt: string, lights: number): string | null {
  if (lights >= GLOW.permanentAt) return null
  const created = Date.parse(createdAt)
  const hours = Math.min(GLOW.baseHours + lights * GLOW.hoursPerLight, GLOW.maxHours)
  return new Date(created + hours * H).toISOString()
}

export function applyLight(post: Pick<Post, "mode" | "createdAt" | "expiresAt">, lights: number) {
  if (post.mode !== "glow") return { mode: post.mode, expiresAt: post.expiresAt ?? null, becamePermanent: false }
  const expiresAt = computeExpiry(post.createdAt, lights)
  return {
    mode: expiresAt ? ("glow" as const) : ("permanent" as const),
    expiresAt,
    becamePermanent: expiresAt === null,
  }
}

export function remainingMs(expiresAt: string | null | undefined, now: number) {
  if (!expiresAt) return Infinity
  return Math.max(0, Date.parse(expiresAt) - now)
}

export function lifeFraction(expiresAt: string | null | undefined, now: number) {
  const ms = remainingMs(expiresAt, now)
  if (ms === Infinity) return 1
  return Math.max(0, Math.min(1, ms / (GLOW.baseHours * H)))
}

export function remainingLabel(expiresAt: string | null | undefined, now: number) {
  const ms = remainingMs(expiresAt, now)
  if (ms === Infinity) return ""
  if (ms <= 0) return "згас"
  const m = Math.round(ms / 60_000)
  if (m < 60) return `ще ${m} хв`
  const h = Math.floor(m / 60)
  return `ще ${h} год`
}

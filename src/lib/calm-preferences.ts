export type CalmPreferences = {
  light: boolean
  replies: boolean
  follows: boolean
  friends: boolean
  messages: boolean
  reactionPush: boolean
  quietEnabled: boolean
  quietStart: string
  quietEnd: string
  timeZone: string
  weeklyDigest: boolean
  liveToasts: boolean
  focus: boolean
  autoplay: boolean
  feedTab: "following" | "for-you"
}

export const DEFAULT_CALM: CalmPreferences = {
  light: true, replies: true, follows: true, friends: true, messages: true,
  reactionPush: false, quietEnabled: false, quietStart: "21:00", quietEnd: "09:00",
  timeZone: "Europe/Kyiv", weeklyDigest: false, liveToasts: true, focus: false, autoplay: true, feedTab: "following",
}
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/

export function readCalmPreferences(value: unknown): CalmPreferences {
  const input = value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {}
  const result = { ...DEFAULT_CALM }
  for (const key of Object.keys(DEFAULT_CALM) as (keyof CalmPreferences)[]) {
    if (typeof DEFAULT_CALM[key] === "boolean" && typeof input[key] === "boolean") Object.assign(result, { [key]: input[key] })
  }
  for (const key of ["quietStart", "quietEnd"] as const) if (typeof input[key] === "string" && TIME.test(input[key])) result[key] = input[key]
  if (input.feedTab === "following" || input.feedTab === "for-you") result.feedTab = input.feedTab
  if (typeof input.timeZone === "string" && input.timeZone.length < 100) {
    try { new Intl.DateTimeFormat("en", { timeZone: input.timeZone }); result.timeZone = input.timeZone } catch {}
  }
  return result
}

export function isQuietTime(prefs: CalmPreferences, now = new Date()): boolean {
  if (!prefs.quietEnabled) return false
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: prefs.timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(now)
  const time = `${parts.find(p => p.type === "hour")!.value}:${parts.find(p => p.type === "minute")!.value}`
  if (prefs.quietStart === prefs.quietEnd) return true
  return prefs.quietStart < prefs.quietEnd
    ? time >= prefs.quietStart && time < prefs.quietEnd
    : time >= prefs.quietStart || time < prefs.quietEnd
}

export type PushCategory = "light" | "replies" | "follows" | "friends" | "messages"
export function mayPush(prefs: CalmPreferences, category: PushCategory, now = new Date()) {
  return prefs[category] && (category !== "light" || prefs.reactionPush) && !isQuietTime(prefs, now)
}

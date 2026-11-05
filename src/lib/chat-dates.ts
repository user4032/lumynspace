import { DEFAULT_LOCALE, INTL_LOCALES, type Locale } from "./i18n/config"

const TIME_ZONE = "Europe/Kyiv"
const calendar = new Intl.DateTimeFormat("en-US-u-ca-gregory-nu-latn", { timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" })
const labels = new Map<string, Intl.DateTimeFormat>()
export type ChatDay = { key: string; label: string; relative: "today" | "yesterday" | null }

function calendarDay(time: number) {
  const parts = calendar.formatToParts(time)
  const year = parts.find(part => part.type === "year")!.value
  const month = parts.find(part => part.type === "month")!.value
  const day = parts.find(part => part.type === "day")!.value
  return { key: `${year}-${month}-${day}`, year, ordinal: Date.UTC(Number(year), Number(month) - 1, Number(day)) / 86400000 }
}

export function describeChatDay(iso: string, now: number, locale: Locale = DEFAULT_LOCALE): ChatDay | null {
  const time = Date.parse(iso)
  if (!Number.isFinite(time)) return null
  const day = calendarDay(time)
  const current = Number.isFinite(now) && now > 0 ? calendarDay(now) : null
  const relative = current?.key === day.key ? "today" : current && current.ordinal - day.ordinal === 1 ? "yesterday" : null
  const showYear = !current || current.year !== day.year
  const cacheKey = `${locale}:${showYear}`
  let formatter = labels.get(cacheKey)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(INTL_LOCALES[locale], { timeZone: TIME_ZONE, day: "numeric", month: "long", ...(showYear ? { year: "numeric" } : {}) })
    labels.set(cacheKey, formatter)
  }
  return { key: day.key, label: formatter.format(time), relative }
}

export function buildChatTimeline<T extends { createdAt: string; senderId: string }>(messages: T[], now: number, locale: Locale = DEFAULT_LOCALE) {
  let previousDay: string | null = null
  return messages.map((message, index) => {
    const day = describeChatDay(message.createdAt, now, locale)
    const sameDay = Boolean(day && day.key === previousDay)
    const startsDay = Boolean(day && !sameDay)
    const grouped = sameDay && messages[index - 1]?.senderId === message.senderId
    previousDay = day?.key ?? null
    return { message, day, startsDay, grouped }
  })
}

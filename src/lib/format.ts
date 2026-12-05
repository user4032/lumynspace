import { isMockMode } from "./env"
import { DEFAULT_LOCALE, INTL_LOCALES, type Locale } from "./i18n/config"

export const MOCK_NOW = Date.parse("2026-10-08T12:00:00.000Z")

export const getNow = () => (isMockMode ? MOCK_NOW : Date.now())
export const nowISO = () => new Date(getNow()).toISOString()

export const minutesAgo = (m: number) => new Date(MOCK_NOW - m * 60_000).toISOString()

const compactCache = new Map<Locale, Intl.NumberFormat>()

function compact(locale: Locale) {
  let fmt = compactCache.get(locale)
  if (!fmt) {
    fmt = new Intl.NumberFormat(INTL_LOCALES[locale], {
      notation: "compact",
      maximumFractionDigits: 1,
    })
    compactCache.set(locale, fmt)
  }
  return fmt
}

export function formatCount(n: number, locale: Locale = DEFAULT_LOCALE) {
  if (n < 1000) return String(n)
  return compact(locale).format(n)
}

export function plural(n: number, forms: [string, string, string]) {
  const mod10 = n % 10
  const mod100 = n % 100
  if (mod10 === 1 && mod100 !== 11) return forms[0]
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return forms[1]
  return forms[2]
}

const dateCache = new Map<Locale, Intl.DateTimeFormat>()
const fullCache = new Map<Locale, Intl.DateTimeFormat>()
const timeCache = new Map<Locale, Intl.DateTimeFormat>()
const relativeCache = new Map<string, Intl.RelativeTimeFormat>()

function dateFmt(locale: Locale) {
  let fmt = dateCache.get(locale)
  if (!fmt) {
    fmt = new Intl.DateTimeFormat(INTL_LOCALES[locale], {
      day: "numeric",
      month: "short",
      timeZone: "Europe/Kyiv",
    })
    dateCache.set(locale, fmt)
  }
  return fmt
}

function fullFmt(locale: Locale) {
  let fmt = fullCache.get(locale)
  if (!fmt) {
    fmt = new Intl.DateTimeFormat(INTL_LOCALES[locale], {
      day: "numeric",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Europe/Kyiv",
    })
    fullCache.set(locale, fmt)
  }
  return fmt
}

function timeFmt(locale: Locale) {
  let fmt = timeCache.get(locale)
  if (!fmt) {
    fmt = new Intl.DateTimeFormat(INTL_LOCALES[locale], {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Europe/Kyiv",
    })
    timeCache.set(locale, fmt)
  }
  return fmt
}

function relative(locale: Locale, always = false) {
  const key = `${locale}:${always}`
  let fmt = relativeCache.get(key)
  if (!fmt) {
    fmt = new Intl.RelativeTimeFormat(INTL_LOCALES[locale], {
      numeric: always ? "always" : "auto",
      style: always ? "long" : "short",
    })
    relativeCache.set(key, fmt)
  }
  return fmt
}

export function timeAgo(iso: string, now: number, locale: Locale = DEFAULT_LOCALE) {
  const diff = Math.max(0, now - Date.parse(iso))
  const m = Math.floor(diff / 60_000)
  if (m < 1) return relative(locale).format(0, "second")
  if (m < 60) return relative(locale).format(-m, "minute")
  const h = Math.floor(m / 60)
  if (h < 24) return relative(locale).format(-h, "hour")
  const d = Math.floor(h / 24)
  if (d < 7) return relative(locale).format(-d, "day")
  return dateFmt(locale).format(new Date(iso))
}

export function timeAgoLong(iso: string, now: number, locale: Locale = DEFAULT_LOCALE) {
  const diff = Math.max(0, now - Date.parse(iso))
  const m = Math.floor(diff / 60_000)
  if (m < 60) return relative(locale).format(-Math.max(0, m), "minute")
  const days = Math.floor(m / (60 * 24))
  if (days >= 1 && days < 7) return relative(locale, true).format(-days, "day")
  return timeAgo(iso, now, locale)
}

export const formatFullDate = (iso: string, locale: Locale = DEFAULT_LOCALE) =>
  fullFmt(locale).format(new Date(iso))

export const formatShortDate = (iso: string, locale: Locale = DEFAULT_LOCALE) =>
  dateFmt(locale).format(new Date(iso))

export const formatTime = (iso: string, locale: Locale = DEFAULT_LOCALE) =>
  timeFmt(locale).format(new Date(iso))

export const formatJoined = (iso: string, locale: Locale = DEFAULT_LOCALE) =>
  new Intl.DateTimeFormat(INTL_LOCALES[locale], {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Europe/Kyiv",
  })
    .format(new Date(iso))
    .replace(/^\d+\s/, "")

export function hashString(s: string) {
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0
  return Math.abs(h)
}

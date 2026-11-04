export const LOCALES = ["uk", "en", "ru", "fi"] as const

export type Locale = (typeof LOCALES)[number]

export const DEFAULT_LOCALE: Locale = "uk"

export const LOCALE_COOKIE = "lumyn_locale"

export const LOCALE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365

export const LOCALE_LABELS: Record<Locale, string> = {
  uk: "Українська",
  en: "English",
  ru: "Русский",
  fi: "Suomi",
}

export const LOCALE_SHORT: Record<Locale, string> = {
  uk: "UK",
  en: "EN",
  ru: "RU",
  fi: "FI",
}

export const INTL_LOCALES: Record<Locale, string> = {
  uk: "uk-UA",
  en: "en-US",
  ru: "ru-RU",
  fi: "fi-FI",
}

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (LOCALES as readonly string[]).includes(value)
}

export function resolveLocale(value: string | null | undefined): Locale {
  if (!value) return DEFAULT_LOCALE
  const base = value.toLowerCase().split(/[-_]/)[0]
  return isLocale(base) ? base : DEFAULT_LOCALE
}

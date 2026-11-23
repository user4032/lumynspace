export const LOCALES = ["uk", "en", "ru", "fi"] as const

export type Locale = (typeof LOCALES)[number]

/** Locales users can actually switch to. Finnish is kept in dictionaries but not shipped yet. */
export const AVAILABLE_LOCALES = ["uk", "en", "ru"] as const

export type AvailableLocale = (typeof AVAILABLE_LOCALES)[number]

export const DEFAULT_LOCALE: AvailableLocale = "uk"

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

export function isAvailableLocale(value: unknown): value is AvailableLocale {
  return typeof value === "string" && (AVAILABLE_LOCALES as readonly string[]).includes(value)
}

export function resolveLocale(value: string | null | undefined): AvailableLocale {
  if (!value) return DEFAULT_LOCALE
  const base = value.toLowerCase().trim().split(/[,;\s]/)[0].split(/[-_]/)[0]
  return isAvailableLocale(base) ? base : DEFAULT_LOCALE
}

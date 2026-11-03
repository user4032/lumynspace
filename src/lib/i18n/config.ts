/** Підтримувані мови інтерфейсу. Порядок — як показуємо у перемикачі. */
export const LOCALES = ["uk", "en", "ru", "fi"] as const

export type Locale = (typeof LOCALES)[number]

export const DEFAULT_LOCALE: Locale = "uk"

/** Cookie без префікса маршруту: мову читає сервер (layout) і клієнт (перемикач). */
export const LOCALE_COOKIE = "lumyn_locale"

/** Рік — достатньо, щоб вибір пережив сесію. */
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

/** BCP-47 для Intl (дати, числа, множина). */
export const INTL_LOCALES: Record<Locale, string> = {
  uk: "uk-UA",
  en: "en-US",
  ru: "ru-RU",
  fi: "fi-FI",
}

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (LOCALES as readonly string[]).includes(value)
}

/** Будь-яке невідоме/порожнє значення зводимо до мови за замовчуванням. */
export function resolveLocale(value: string | null | undefined): Locale {
  if (!value) return DEFAULT_LOCALE
  // Дозволяємо "en-US" тощо — беремо базову мову.
  const base = value.toLowerCase().split(/[-_]/)[0]
  return isLocale(base) ? base : DEFAULT_LOCALE
}

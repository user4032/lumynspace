import type { Locale } from "./config"
import { messages, type MessageKey } from "./messages"

type Dict = Partial<Record<MessageKey, string>>

/** Українська — повний словник; решта можуть бути частковими. */
const DICTS = messages as unknown as Record<Locale, Dict>

export type TranslateVars = Record<string, string | number>

export type Translate = (key: MessageKey, vars?: TranslateVars) => string
export type TranslatePlural = (base: string, count: number, vars?: TranslateVars) => string

function interpolate(raw: string, vars?: TranslateVars) {
  if (!vars) return raw
  return raw.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in vars ? String(vars[name]) : match
  )
}

/**
 * Ключ → рядок. Ланцюжок фолбеків: обрана мова → англійська → українська → сам ключ.
 * Так частковий переклад не ламає інтерфейс.
 */
export function translate(locale: Locale, key: MessageKey, vars?: TranslateVars) {
  const raw = DICTS[locale]?.[key] ?? DICTS.en[key] ?? messages.uk[key] ?? key
  return interpolate(raw, vars)
}

/**
 * Множина: `tp("feed.newPosts", 3)` шукає `feed.newPosts.one|few|many|other`
 * за правилами Intl.PluralRules для поточної мови.
 */
export function translatePlural(
  locale: Locale,
  base: string,
  count: number,
  vars?: TranslateVars
) {
  const category = new Intl.PluralRules(locale).select(count)
  const candidates = [`${base}.${category}`, `${base}.other`] as MessageKey[]
  const own = DICTS[locale]
  const raw =
    candidates.map((k) => own?.[k]).find(Boolean) ??
    candidates.map((k) => DICTS.en[k]).find(Boolean) ??
    candidates.map((k) => messages.uk[k]).find(Boolean) ??
    base
  return interpolate(raw, { count, ...vars })
}

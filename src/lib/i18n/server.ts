import "server-only"

import { cookies } from "next/headers"
import { LOCALE_COOKIE, resolveLocale, type Locale } from "./config"
import { translate, translatePlural, type Translate, type TranslatePlural } from "./translate"

export type Translator = {
  locale: Locale
  t: Translate
  tp: TranslatePlural
}

export function createTranslator(locale: Locale): Translator {
  return {
    locale,
    t: (key, vars) => translate(locale, key, vars),
    tp: (base, count, vars) => translatePlural(locale, base, count, vars),
  }
}

/** Мова з cookie. Викликати лише в запитах (Server Components / Actions). */
export async function getLocale(): Promise<Locale> {
  const store = await cookies()
  return resolveLocale(store.get(LOCALE_COOKIE)?.value)
}

export async function getT(): Promise<Translator> {
  return createTranslator(await getLocale())
}

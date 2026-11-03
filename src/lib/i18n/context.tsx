"use client"

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import {
  LOCALE_COOKIE,
  LOCALE_COOKIE_MAX_AGE,
  type Locale,
} from "./config"
import { translate, translatePlural, type Translate, type TranslatePlural } from "./translate"

type I18nValue = {
  locale: Locale
  t: Translate
  tp: TranslatePlural
  /** Зберігає вибір у cookie і перезавантажує серверний рендер. */
  setLocale: (locale: Locale) => void
}

const I18nContext = createContext<I18nValue | null>(null)

function writeLocaleCookie(locale: Locale) {
  if (typeof document === "undefined") return
  document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=${LOCALE_COOKIE_MAX_AGE}; samesite=lax`
}

export function I18nProvider({
  locale: initialLocale,
  children,
}: {
  locale: Locale
  children: React.ReactNode
}) {
  const router = useRouter()
  const [locale, setLocaleState] = useState(initialLocale)

  useEffect(() => {
    document.documentElement.lang = locale
  }, [locale])

  const setLocale = useCallback(
    (next: Locale) => {
      writeLocaleCookie(next)
      setLocaleState(next)
      router.refresh()
    },
    [router]
  )

  const value = useMemo<I18nValue>(
    () => ({
      locale,
      t: (key, vars) => translate(locale, key, vars),
      tp: (base, count, vars) => translatePlural(locale, base, count, vars),
      setLocale,
    }),
    [locale, setLocale]
  )

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n() {
  const ctx = useContext(I18nContext)
  if (!ctx) throw new Error("useI18n must be used inside <I18nProvider>")
  return ctx
}

/** Короткі хелпери для компонентів, яким потрібен лише переклад. */
export function useT() {
  return useI18n().t
}

export function useTp() {
  return useI18n().tp
}

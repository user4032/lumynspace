import type { Metadata } from "next"
import { DEFAULT_LOCALE, INTL_LOCALES, type Locale } from "./i18n/config"

export function pageMeta(title: string, description: string, path: string, locale: Locale = DEFAULT_LOCALE): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      title: `${title} · Lumyn`,
      description,
      url: path,
      siteName: "Lumyn",
      locale: INTL_LOCALES[locale].replace("-", "_"),
      type: "website",
      images: ["/api/og"],
    },
  }
}

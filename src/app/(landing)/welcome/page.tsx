import type { Metadata } from "next"
import { LandingView } from "@/components/landing/landing-view"
import { INTL_LOCALES } from "@/lib/i18n/config"
import { getT } from "@/lib/i18n/server"

export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getT()
  const title = t("welcome.metaTitle")
  const description = t("welcome.metaDesc")
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: "/welcome" },
    openGraph: {
      url: "/welcome",
      title,
      description,
      locale: INTL_LOCALES[locale].replace("-", "_"),
      images: ["/api/og"],
    },
  }
}

export default async function WelcomePage() {
  const { locale } = await getT()
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "Organization", "@id": "https://lumyn.space/#org", name: "Lumyn", url: "https://lumyn.space", logo: "https://lumyn.space/icon-512.png" },
      { "@type": "WebSite", "@id": "https://lumyn.space/#site", name: "Lumyn", url: "https://lumyn.space", inLanguage: INTL_LOCALES[locale], publisher: { "@id": "https://lumyn.space/#org" } },
    ],
  }
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <LandingView />
    </>
  )
}

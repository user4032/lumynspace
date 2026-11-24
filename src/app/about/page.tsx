import type { Metadata } from "next"
import { pageMeta } from "@/lib/seo"
import { LegalShell } from "@/components/legal-shell"
import { AboutView } from "@/components/about-view"
import { getT } from "@/lib/i18n/server"

export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getT()
  return pageMeta(t("about.metaTitle"), t("about.metaDesc"), "/about", locale)
}

export default function AboutPage() {
  return <LegalShell><AboutView/></LegalShell>
}

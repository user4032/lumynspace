"use client"

import Link from "next/link"
import { Logo } from "@/components/logo"
import { useT } from "@/lib/i18n/context"

export function PublicFooter() {
  const t = useT()
  return (
    <footer className="flex flex-wrap items-center justify-between gap-4 border-t px-5 py-5 text-xs text-muted-foreground sm:px-8">
      <Logo withWordmark={false} />
      <nav aria-label={t("footer.about")} className="flex flex-wrap gap-4">
        <Link href="/about" className="hover:text-foreground">{t("footer.about")}</Link>
        <Link href="/download" className="hover:text-foreground">{t("pub.footer.downloadApp")}</Link>
        <Link href="/contact" className="hover:text-foreground">{t("footer.contact")}</Link>
        <Link href="/terms" className="hover:text-foreground">{t("footer.terms")}</Link>
        <Link href="/privacy" className="hover:text-foreground">{t("footer.privacy")}</Link>
        <Link href="/guidelines" className="hover:text-foreground">{t("pub.footer.guidelines")}</Link>
      </nav>
      <span>OZHKHVSKI</span>
    </footer>
  )
}

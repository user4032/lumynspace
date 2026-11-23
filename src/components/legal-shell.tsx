"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Logo } from "@/components/logo"
import { useMounted } from "@/components/theme-toggle"
import { PublicAccountProvider, ReturnToApp, usePublicAccount } from "@/components/public-account"
import { PublicHeader } from "@/components/public-header"
import { useT } from "@/lib/i18n/context"
import type { MessageKey } from "@/lib/i18n/messages"
import { cn } from "@/lib/utils"

const PAGES: { href: string; key: MessageKey }[] = [
  { href: "/about", key: "footer.about" },
  { href: "/guidelines", key: "footer.rules" },
  { href: "/terms", key: "footer.terms" },
  { href: "/privacy", key: "pub.footer.privacy" },
  { href: "/contact", key: "footer.contact" },
  { href: "/support", key: "pub.myTickets" },
]

const FOOTER: { titleKey: MessageKey; links: { href: string; key: MessageKey }[] }[] = [
  {
    titleKey: "pub.footer.product",
    links: [
      { href: "/welcome", key: "pub.footer.start" },
      { href: "/download", key: "pub.footer.downloadApp" },
      { href: "/about", key: "footer.about" },
      { href: "/login", key: "pub.login" },
    ],
  },
  {
    titleKey: "pub.footer.rules",
    links: [
      { href: "/guidelines", key: "pub.footer.guidelines" },
      { href: "/terms", key: "pub.footer.terms" },
      { href: "/privacy", key: "pub.footer.privacy" },
    ],
  },
  {
    titleKey: "pub.footer.contactGroup",
    links: [
      { href: "/contact", key: "footer.contact" },
      { href: "/contact#support", key: "pub.footer.support" },
      { href: "/support", key: "pub.myTickets" },
      { href: "mailto:privacy@lumyn.space", key: "pub.footer.privacy" },
    ],
  },
]

export function LegalShell({ children }: { children: React.ReactNode }) {
  return <PublicAccountProvider><LegalShellContent>{children}</LegalShellContent></PublicAccountProvider>
}

export function LegalShellContent({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const mounted = useMounted()
  const account = usePublicAccount()
  const t = useT()
  const about = pathname === "/about"
  const navigation = <nav aria-label={t("pub.infoNavAria")} className="max-w-full overflow-x-auto">
    <div className="mx-auto flex w-max items-center gap-1">
      {PAGES.map(page => <Link key={page.href} href={page.href} aria-current={pathname === page.href ? "page" : undefined} className={cn("shrink-0 rounded-full px-3 py-1.5 text-[13px] font-medium whitespace-nowrap transition-colors", pathname === page.href ? "bg-muted text-foreground" : "text-muted-foreground hover:bg-muted/60 hover:text-foreground")}>{t(page.key)}</Link>)}
    </div>
  </nav>

  return (
    <div className="relative isolate flex min-h-dvh flex-col bg-background text-foreground">
      {about && <div aria-hidden="true" className="welcome-atmosphere"/>}
      <PublicHeader navigation={navigation} returnAction={<ReturnToApp/>}/>
      <main className="flex-1">
        {children}
      </main>

      <footer className="border-t border-border/60">
        <div className="mx-auto grid max-w-5xl gap-8 px-5 py-12 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <Logo />
            <p className="mt-3 max-w-56 text-[13px] leading-relaxed text-muted-foreground">
              {t("pub.footer.tagline")}
            </p>
          </div>
          {FOOTER.map((col) => (
            <nav key={col.titleKey} aria-label={t(col.titleKey)}>
              <p className="text-[13px] font-semibold">{t(col.titleKey)}</p>
              <ul className="mt-3 space-y-2">
                {col.links.filter(link => link.href !== "/login" || account.status === "guest").map((l) => (
                  <li key={`${l.href}-${l.key}`}>
                    <Link href={l.href} className="text-[13px] text-muted-foreground transition-colors hover:text-foreground">
                      {t(l.key)}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <div className="border-t border-border/60">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-5 py-4 text-xs text-muted-foreground">
            <span>{t("pub.footer.rights", { year: mounted ? new Date().getFullYear() : 2026 })}</span>
            <span>OZHKHVSKI</span>
          </div>
        </div>
      </footer>
    </div>
  )
}

"use client"

import { Download } from "lucide-react"
import Link from "next/link"
import type { ReactNode } from "react"
import { cn } from "@/lib/utils"
import { Logo } from "@/components/logo"
import { Button } from "@/components/ui/button"
import { LanguageSwitcher } from "@/components/language-switcher"
import { ThemeSwitcher } from "@/components/theme-toggle"
import { PublicAccountMenu, usePublicAccount } from "@/components/public-account"
import { useT } from "@/lib/i18n/context"
import { useScrolledHeader } from "@/hooks/use-scrolled-header"

export function PublicHeader({ reservationHref = "/welcome#waitlist", navigation, returnAction }: { reservationHref?: string; navigation?: ReactNode; returnAction?: ReactNode }) {
  const header = useScrolledHeader()
  const account = usePublicAccount()
  const t = useT()
  return <header ref={header} data-public-header className={cn("welcome-header sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6", navigation && "lg:grid lg:grid-cols-[auto_minmax(0,1fr)_auto]")}>
    <div className="flex items-center gap-2"><Link href="/" aria-label={t("pub.homeAria")} className="inline-flex h-8 shrink-0 items-center rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"><Logo/></Link>{returnAction && <div className="max-sm:[&_span]:hidden">{returnAction}</div>}</div>
    {navigation && <div className="order-last w-full min-w-0 lg:order-none">{navigation}</div>}
    <div className="ml-auto flex items-center gap-2">
      <LanguageSwitcher/><ThemeSwitcher/>
      <Button variant="outline" size="sm" className="public-glass-button rounded-full max-sm:size-8 max-sm:p-0" asChild><Link href="/download" aria-label={t("pub.download")}><Download className="sm:hidden"/><span className="hidden sm:inline">{t("pub.download")}</span></Link></Button>
      <PublicAccountMenu/>
      {account.status === "guest" && <><Button variant="ghost" size="sm" asChild><Link href="/login">{t("pub.login")}</Link></Button><Button size="sm" className="public-glass-button hidden rounded-full min-[640px]:inline-flex" asChild><a href={reservationHref}>{t("pub.reserve")}</a></Button></>}
    </div>
  </header>
}

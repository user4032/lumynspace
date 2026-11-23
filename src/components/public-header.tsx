"use client"

import Link from "next/link"
import { Logo } from "@/components/logo"
import { Button } from "@/components/ui/button"
import { LanguageSwitcher } from "@/components/language-switcher"
import { ThemeSwitcher } from "@/components/theme-toggle"
import { PublicAccountMenu, usePublicAccount } from "@/components/public-account"
import { useScrolledHeader } from "@/hooks/use-scrolled-header"

export function PublicHeader({ reservationHref = "/welcome#waitlist" }: { reservationHref?: string }) {
  const header = useScrolledHeader()
  const account = usePublicAccount()
  return <header ref={header} data-public-header className="welcome-header sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
    <div className="flex items-center gap-2"><Link href="/" aria-label="Lumyn — на головну" className="inline-flex h-8 shrink-0 items-center rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"><Logo/></Link></div>
    <div className="flex items-center gap-2">
      <LanguageSwitcher/><ThemeSwitcher/>
      <Button variant="outline" size="sm" className="hidden rounded-full sm:inline-flex" asChild><Link href="/download">Завантажити</Link></Button>
      <PublicAccountMenu/>
      {account.status === "guest" && <><Button variant="ghost" size="sm" asChild><Link href="/login">Увійти</Link></Button><Button size="sm" className="hidden rounded-full min-[640px]:inline-flex" asChild><a href={reservationHref}>Забронювати нік</a></Button></>}
    </div>
  </header>
}

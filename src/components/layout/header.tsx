"use client"

import Link from "next/link"
import { Bell, PenSquare, Search } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { Logo } from "@/components/logo"
import { useMe } from "@/lib/viewer-store"
import { isMockMode } from "@/lib/env"
import { useCommandMenu } from "./command-menu"
import { useUnreadCounts } from "@/hooks/useUnreadCounts"
import { useT } from "@/lib/i18n/context"
import { SidebarToggle } from "./sidebar-controls"
import { AccountMenu } from "./account-menu"
import { FocusToggle } from "@/components/calm-controls"
import { DesktopMenu } from "./desktop-menu"
import { DesktopHistoryButtons, DesktopWindowButtons } from "@/components/desktop-shell"
import { useScrolledHeader } from "@/hooks/use-scrolled-header"
import { MobileSessionLogo } from "./mobile-session-logo"

export function Header({ guest = false }: { guest?: boolean }) {
  return guest ? <GuestHeader /> : <AuthenticatedHeader />
}

function GuestHeader() {
  const t = useT()
  return <header className="sticky top-0 z-40 border-b bg-background/90 backdrop-blur-xl"><div className="mx-auto flex h-14 max-w-[1040px] items-center justify-between gap-3 px-4"><Link href="/welcome" aria-label="Lumyn" className="shrink-0"><Logo /></Link><nav aria-label="Гостьова навігація" className="flex items-center gap-2"><Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex"><Link href="/demo">Демо</Link></Button><Button asChild variant="ghost" size="sm"><Link href="/updates">{t("nav.updates")}</Link></Button><Button asChild variant="brand" size="sm"><Link href="/login">Увійти</Link></Button></nav></div></header>
}

function AuthenticatedHeader() {
  const header = useScrolledHeader()
  const { setOpen } = useCommandMenu()
  const me = useMe()
  const unread = useUnreadCounts(null)
  const t = useT()

  return (
    <header ref={header} data-app-header className="welcome-header desktop-glass sticky top-0 z-40">
      <div className="relative flex h-14 items-center gap-3 px-4">
        <div className="flex shrink-0 items-center gap-2.5">
          <SidebarToggle openLabel={t("nav.openMenu")} closeLabel={t("nav.closeMenu")} />
          <Link href="/" data-desktop-home aria-label={t("nav.openHome")} className="hidden h-10 items-center rounded-xl px-2.5 leading-none outline-none transition-colors hover:bg-foreground/5 focus-visible:ring-2 focus-visible:ring-ring md:inline-flex">
            <Logo />
          </Link>
          <DesktopMenu />
          <DesktopHistoryButtons/>
          {isMockMode && (
            <Tooltip>
              <TooltipTrigger asChild>
                <span className="hidden h-5 items-center rounded-full border px-2 font-mono text-[10px] font-medium tracking-wider text-muted-foreground uppercase xl:inline-flex">
                  {t("nav.demo")}
                </span>
              </TooltipTrigger>
              <TooltipContent>{t("nav.demoHint")}</TooltipContent>
            </Tooltip>
          )}
        </div>

        <div className="hidden flex-1 justify-end md:flex md:justify-center">
          <button
            onClick={() => setOpen(true)}
            aria-label={t("nav.searchAria")}
            className="group hidden h-9 items-center gap-2.5 rounded-full text-sm text-muted-foreground transition-colors hover:text-foreground sm:flex sm:w-full sm:max-w-[380px] sm:bg-card/70 sm:px-4 sm:hover:bg-card"
          >
            <Search className="size-4" />
            <span className="hidden flex-1 truncate text-left sm:inline">{t("nav.searchPlaceholder")}</span>
          </button>
        </div>

        <div data-header-actions className="desktop-no-drag hidden shrink-0 items-center gap-1 md:flex lg:justify-end">
          <FocusToggle />
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="icon-sm" asChild className="relative">
                <Link href="/notifications" aria-label={unread.notifications ? t("nav.notificationsAriaCount", { count: unread.notifications }) : t("nav.notificationsAria")}>
                  <Bell />
                  {isMockMode && <span className="absolute top-1.5 right-1.5 size-1.5 rounded-full bg-brand ring-2 ring-background" />}
                  {!isMockMode && unread.notifications > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-brand px-1 font-mono text-[9px] font-semibold text-brand-foreground ring-2 ring-background tabular">
                      {unread.notifications > 99 ? "99+" : unread.notifications}
                    </span>
                  )}
                </Link>
              </Button>
            </TooltipTrigger>
            <TooltipContent>{t("nav.notificationsAria")}</TooltipContent>
          </Tooltip>
          <Button size="sm" asChild className="ml-1 hidden sm:inline-flex xl:hidden">
            <Link href="/?compose=1">
              <PenSquare />
              {t("nav.post")}
            </Link>
          </Button>

          <AccountMenu user={me} showName />
          <DesktopWindowButtons />
        </div>
        <MobileSessionLogo />
      </div>
    </header>
  )
}

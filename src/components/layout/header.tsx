"use client"

import Link from "next/link"
import { Bell, LogOut, Newspaper, PenSquare, Search, Info, Settings, Shield, Ticket, User } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { Logo } from "@/components/logo"
import { ThemeSwitcher, ThemeToggle } from "@/components/theme-toggle"
import { UserAvatar } from "@/components/user-avatar"
import { useMe, viewerActions } from "@/lib/viewer-store"
import { CloseFriendsIcon } from "@/components/icons"
import { isMockMode } from "@/lib/env"
import { signOut } from "@/lib/actions/auth"
import { Kbd, useCommandMenu } from "./command-menu"
import { useUnreadCounts } from "@/hooks/useUnreadCounts"
import { LanguageSwitcher } from "@/components/language-switcher"
import { useT } from "@/lib/i18n/context"
import { SidebarToggle } from "./sidebar-controls"
import { FocusToggle } from "@/components/calm-controls"

export function Header({ guest = false }: { guest?: boolean }) {
  return guest ? <GuestHeader /> : <AuthenticatedHeader />
}

function GuestHeader() {
  const t = useT()
  return <header className="sticky top-0 z-40 border-b bg-background/90 backdrop-blur-xl"><div className="mx-auto flex h-14 max-w-[1040px] items-center justify-between gap-3 px-4"><Link href="/welcome" aria-label="Lumyn" className="shrink-0"><Logo /></Link><nav aria-label="Гостьова навігація" className="flex items-center gap-2"><Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex"><Link href="/demo">Демо</Link></Button><Button asChild variant="ghost" size="sm"><Link href="/updates">{t("nav.updates")}</Link></Button><LanguageSwitcher /><Button asChild variant="brand" size="sm"><Link href="/login">Увійти</Link></Button></nav></div></header>
}

function AuthenticatedHeader() {
  const { setOpen } = useCommandMenu()
  const me = useMe()
  const unread = useUnreadCounts(null)
  const t = useT()

  return (
    <header className="sticky top-0 z-40 border-b bg-background/75 backdrop-blur-xl supports-backdrop-filter:bg-background/60">
      <div className="flex h-14 items-center gap-3 px-4">
        <div className="flex shrink-0 items-center gap-2.5">
          <SidebarToggle openLabel={t("nav.openMenu")} closeLabel={t("nav.closeMenu")} />
          <Link href="/" aria-label={t("nav.openHome")} className="inline-flex items-center rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <Logo className="max-[400px]:[&>span]:hidden" />
          </Link>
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

        <div className="flex flex-1 justify-end sm:justify-center">
          <button
            onClick={() => setOpen(true)}
            aria-label={t("nav.searchAria")}
            className="group flex h-9 items-center gap-2.5 rounded-full text-sm text-muted-foreground transition-colors hover:text-foreground max-sm:size-8 max-sm:justify-center sm:w-full sm:max-w-[380px] sm:bg-card/70 sm:px-4 sm:hover:bg-card"
          >
            <Search className="size-4" />
            <span className="hidden flex-1 truncate text-left sm:inline">{t("nav.searchPlaceholder")}</span>
            <span className="hidden items-center gap-1 sm:flex">
              <Kbd>⌘</Kbd>
              <Kbd>K</Kbd>
            </span>
          </button>
        </div>

        <div className="flex shrink-0 items-center gap-1 lg:w-[300px] lg:justify-end">
          <span className="hidden sm:inline-flex"><LanguageSwitcher /></span>
          <ThemeToggle />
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

          <DropdownMenu>
            <DropdownMenuTrigger className="ml-1.5 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <UserAvatar user={me} size="md" className="size-8" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64">
              <DropdownMenuLabel className="px-2 py-2">
                <div className="text-sm font-medium text-foreground">{me.name}</div>
                <div className="text-xs font-normal text-muted-foreground">@{me.username}</div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                <DropdownMenuItem asChild>
                  <Link href={`/${me.username}`}>
                    <User /> {t("nav.profile")} <DropdownMenuShortcut>⇧P</DropdownMenuShortcut>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/settings">
                    <Settings /> {t("nav.settings")} <DropdownMenuShortcut>⌘,</DropdownMenuShortcut>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/settings/privacy">
                    <Shield /> {t("nav.privacy")}
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/settings/close-friends">
                    <CloseFriendsIcon className="text-close" /> {t("nav.closeFriends")}
                  </Link>
                </DropdownMenuItem>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link href="/updates">
                  <Newspaper /> {t("nav.updates")}
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href="/welcome">
                  <Info /> {t("nav.about")}
                </Link>
              </DropdownMenuItem>
              {isMockMode && (
                <DropdownMenuItem asChild>
                  <Link href="/onboarding">
                    <Ticket /> {t("nav.onboardingDemo")}
                  </Link>
                </DropdownMenuItem>
              )}
              <DropdownMenuSeparator />
              <div className="flex items-center justify-between px-2 py-1.5 text-sm">
                <span className="text-muted-foreground">{t("nav.theme")}</span>
                <ThemeSwitcher />
              </div>
              <DropdownMenuSeparator />
              <div className="flex items-center justify-between px-2 py-1.5 text-sm">
                <span className="text-muted-foreground">{t("common.language")}</span>
                <LanguageSwitcher />
              </div>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onSelect={() => {
                  // не лишаємо мій профіль у localStorage для наступного акаунта
                  if (!isMockMode) viewerActions.reset()
                  void signOut()
                }}
              >
                <LogOut /> {t("nav.signOut")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  )
}

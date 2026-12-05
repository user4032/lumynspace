"use client"

import Link from "next/link"
import { Suspense } from "react"
import { usePathname } from "next/navigation"
import { Download, Search } from "lucide-react"
import { DraftsNavIcon, SettingsNavIcon } from "./navigation-icons"
import { Button } from "@/components/ui/button"
import { UserAvatar } from "@/components/user-avatar"
import { useMe } from "@/lib/viewer-store"
import { cn } from "@/lib/utils"
import { isActive, navItems, withBadges, withMyProfile } from "./nav-items"
import { useUnreadCounts } from "@/hooks/useUnreadCounts"
import { useT } from "@/lib/i18n/context"
import { SidebarPanel } from "./sidebar-controls"
import { AudioMiniPlayer } from "@/components/audio-mini-player"
import { AccountMenu } from "./account-menu"

const mobileShortcuts = ["/", "/messages", "/explore", "/clips"]

function ActiveNav({ mobile = false }: { mobile?: boolean }) {
  const pathname = usePathname()
  return <SidebarNav pathname={pathname} mobile={mobile} />
}

function SidebarNav({ pathname, mobile = false }: { pathname: string | null; mobile?: boolean }) {
  const me = useMe()
  const unread = useUnreadCounts(pathname)
  const t = useT()
  const items = withBadges(withMyProfile(navItems, me.username), unread)
  const visible = mobile
    ? [...mobileShortcuts.flatMap(href => items.filter(item => item.href === href)), ...items.filter(item => !mobileShortcuts.includes(item.href) && item.href !== "/settings")]
    : items
  return (
    <nav aria-label={t("nav.mainAria")} className="flex shrink-0 flex-col gap-1">
      {visible.map((item, index) => {
        const active = pathname !== null && isActive(pathname, item.href)
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "group relative flex h-10 shrink-0 items-center gap-3 rounded-xl px-3 text-[14px] font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
              mobile && "h-11 rounded-2xl",
              mobile && index < mobileShortcuts.length && "h-12 text-base text-foreground",
              mobile && index === mobileShortcuts.length && "mt-2",
              active ? "bg-brand/12 text-brand" : "text-muted-foreground hover:bg-subtle hover:text-foreground"
            )}
          >
            <item.icon className="size-[18px] shrink-0" strokeWidth={active ? 2.2 : 1.8} />
            <span>{t(item.labelKey)}</span>
            {item.badge ? (
              <span className="ml-auto inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-brand/15 px-1.5 font-mono text-[11px] font-semibold text-brand tabular">
                {item.badge}
              </span>
            ) : null}
          </Link>
        )
      })}
    </nav>
  )
}

export function Sidebar() {
  const me = useMe()
  const t = useT()
  return (
    <>
    <SidebarPanel
      title={t("nav.mainAria")}
      closeLabel={t("nav.closeMenu")}
      mobileChildren={<>
        <Suspense fallback={<SidebarNav pathname={null} mobile />}><ActiveNav mobile /></Suspense>
        <Button asChild variant="ghost" className="mt-1 shrink-0 justify-start rounded-2xl [@media(display-mode:standalone)]:hidden">
          <Link href="/download"><Download />{t("pub.download")}</Link>
        </Button>
      </>}
      mobileFooter={<>
        <AccountMenu user={me} sidebar />
        <div className="mt-2 flex items-center justify-between gap-2">
          <Button asChild className="h-11 rounded-full px-4"><Link href="/?compose=1"><DraftsNavIcon />{t("nav.newPost")}</Link></Button>
          <div className="flex rounded-full bg-foreground/7 p-0.5">
            <Button asChild variant="ghost" size="icon" className="size-10 rounded-full"><Link href="/explore" aria-label={t("nav.searchAria")}><Search /></Link></Button>
            <Button asChild variant="ghost" size="icon" className="size-10 rounded-full"><Link href="/settings" aria-label={t("nav.settings")}><SettingsNavIcon /></Link></Button>
          </div>
        </div>
      </>}
    >
      <Suspense fallback={<SidebarNav pathname={null} />}>
        <ActiveNav />
      </Suspense>
      <Button asChild size="lg" variant="brand" className="mt-4 shrink-0">
        <Link href="/?compose=1" aria-label={t("nav.newPost")}>
          <DraftsNavIcon />
          <span>{t("nav.newPost")}</span>
        </Link>
      </Button>

      <div className="mt-auto hidden shrink-0 md:grid md:gap-2">
      <Suspense fallback={null}><AudioMiniPlayer /></Suspense>
      <Link
        href={me.username ? `/${me.username}` : "#"}
        className="flex items-center gap-3 rounded-xl p-2 transition-colors hover:bg-subtle"
      >
        <UserAvatar user={me} size="md" showOnline />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">{me.name}</span>
          <span className="block truncate text-xs text-muted-foreground">@{me.username}</span>
        </span>
      </Link>
      </div>
    </SidebarPanel>
    </>
  )
}

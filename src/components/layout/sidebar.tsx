"use client"

import Link from "next/link"
import { Suspense } from "react"
import { usePathname } from "next/navigation"
import { Download, PenSquare } from "lucide-react"
import { Button } from "@/components/ui/button"
import { UserAvatar } from "@/components/user-avatar"
import { useMe } from "@/lib/viewer-store"
import { cn } from "@/lib/utils"
import { isActive, navItems, withBadges, withMyProfile } from "./nav-items"
import { useUnreadCounts } from "@/hooks/useUnreadCounts"
import { useT } from "@/lib/i18n/context"
import { SidebarPanel } from "./sidebar-controls"
import { AccountMenu } from "./account-menu"

function ActiveNav() {
  const pathname = usePathname()
  return <SidebarNav pathname={pathname} />
}

function SidebarNav({ pathname }: { pathname: string | null }) {
  const me = useMe()
  const unread = useUnreadCounts(pathname)
  const t = useT()
  return (
    <nav aria-label={t("nav.mainAria")} className="flex shrink-0 flex-col gap-1">
      {withBadges(withMyProfile(navItems, me.username), unread).map((item) => {
        const active = pathname !== null && isActive(pathname, item.href)
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "group relative flex h-10 shrink-0 items-center gap-3 rounded-xl px-3 text-[14px] font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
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
    <SidebarPanel title={t("nav.mainAria")} closeLabel={t("nav.closeMenu")}>
      <Suspense fallback={<SidebarNav pathname={null} />}>
        <ActiveNav />
      </Suspense>
      <Button asChild variant="outline" className="mt-3 shrink-0 lg:hidden [@media(display-mode:standalone)]:hidden">
        <Link href="/download"><Download/>{t("pub.download")}</Link>
      </Button>

      <Button asChild size="lg" variant="brand" className="mt-4 shrink-0">
        <Link href="/?compose=1" aria-label={t("nav.newPost")}>
          <PenSquare />
          <span>{t("nav.newPost")}</span>
        </Link>
      </Button>

      <div className="mt-auto md:hidden"><AccountMenu user={me} sidebar /></div>
      <Link
        href={me.username ? `/${me.username}` : "#"}
        className="mt-auto hidden shrink-0 items-center gap-3 rounded-xl p-2 transition-colors hover:bg-subtle md:flex"
      >
        <UserAvatar user={me} size="md" showOnline />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">{me.name}</span>
          <span className="block truncate text-xs text-muted-foreground">@{me.username}</span>
        </span>
      </Link>
    </SidebarPanel>
    </>
  )
}

"use client"

import Link from "next/link"
import { Suspense, type CSSProperties } from "react"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"
import { isActive } from "./nav-items"
import { useUnreadCounts } from "@/hooks/useUnreadCounts"
import { useT } from "@/lib/i18n/context"
import { useMe } from "@/lib/viewer-store"
import { UserAvatar } from "@/components/user-avatar"

import { ChatNavIcon, ClipsNavIcon, ExploreNavIcon, HomeNavIcon, ProfileNavIcon } from "./navigation-icons"

export function MobileNav() {
  return (
    <Suspense fallback={<MobileNavInner pathname={null} />}>
      <ActiveMobileNav />
    </Suspense>
  )
}

function ActiveMobileNav() {
  return <MobileNavInner pathname={usePathname()} />
}

function MobileNavInner({ pathname }: { pathname: string | null }) {
  const unread = useUnreadCounts(pathname)
  const me = useMe()
  const t = useT()
  const items = [
    { href: "/", label: t("nav.home"), icon: HomeNavIcon },
    { href: "/clips", label: t("nav.clips"), icon: ClipsNavIcon },
    { href: "/explore", label: t("nav.explore"), icon: ExploreNavIcon },
    { href: "/messages", label: t("nav.messages"), icon: ChatNavIcon, badge: unread.messages },
    { href: me.username ? `/${me.username}` : "/settings", label: t("nav.profile"), icon: ProfileNavIcon, profile: true },
  ]
  const activeIndex = items.findIndex(item => pathname !== null && isActive(pathname, item.href))
  return (
    <nav
      data-desktop-hide
      data-mobile-nav
      aria-label={t("nav.mobileAria")}
      className="mobile-nav-dock fixed inset-x-0 z-40 px-3 md:hidden"
    >
      <ul className="mobile-nav-glass mx-auto grid h-14 max-w-80 grid-cols-5 items-center p-1" style={{ "--active-index": Math.max(0, activeIndex) } as CSSProperties}>
        <li aria-hidden="true" className="mobile-nav-selection" data-visible={activeIndex >= 0} />
        {items.map((item, index) => {
          const active = activeIndex === index
          const contents = <>
            {item.profile && me.username ? <UserAvatar user={me} size="sm" className="size-6" borderless /> : <item.icon aria-hidden="true" />}
            {item.badge ? <span className="mobile-nav-badge" aria-hidden="true">{item.badge > 99 ? "99+" : item.badge}</span> : null}
          </>
          const className = cn("mobile-nav-item", active && "mobile-nav-item-active")
          return (
            <li key={item.href} className="relative z-10 min-w-0">
              <Link
                href={item.href}
                onClick={item.href === "/" && pathname === "/" ? event => {
                  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                  event.preventDefault()
                  window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" })
                } : undefined}
                aria-label={item.badge ? `${item.label} · ${item.badge}` : item.label}
                aria-current={active ? "page" : undefined}
                className={className}
              >
                {contents}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

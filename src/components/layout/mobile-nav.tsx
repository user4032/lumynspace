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

const dockIcons = {
  home: <path d="M2.8 10.2a3 3 0 0 1 1.1-2.3l6.1-5a3.2 3.2 0 0 1 4 0l6.1 5a3 3 0 0 1 1.1 2.3v8.6a2.5 2.5 0 0 1-2.5 2.5H15v-5.1a3 3 0 0 0-6 0v5.1H5.3a2.5 2.5 0 0 1-2.5-2.5z" />,
  clips: <><path d="M6 3h12a1 1 0 0 1 0 2H6a1 1 0 0 1 0-2Z" /><path fillRule="evenodd" d="M6.5 7h11A4.5 4.5 0 0 1 22 11.5v5a4.5 4.5 0 0 1-4.5 4.5h-11A4.5 4.5 0 0 1 2 16.5v-5A4.5 4.5 0 0 1 6.5 7Zm4 3.5v7l5.5-3.5z" /></>,
  explore: <path fillRule="evenodd" d="M12 1.8a10.2 10.2 0 1 1 0 20.4 10.2 10.2 0 0 1 0-20.4Zm5.5 4.7-7.9 3.1-3.1 7.9 7.9-3.1zM12 10.6a1.4 1.4 0 1 1 0 2.8 1.4 1.4 0 0 1 0-2.8Z" />,
  chat: <path fillRule="evenodd" d="M8 3h8a6 6 0 0 1 6 6v5a6 6 0 0 1-6 6h-5.8l-5 2.5a.8.8 0 0 1-1.2-.7v-3.5A6 6 0 0 1 2 14V9a6 6 0 0 1 6-6Zm-.5 6a1 1 0 0 0 0 2h9a1 1 0 0 0 0-2Zm0 4a1 1 0 0 0 0 2h5a1 1 0 0 0 0-2Z" />,
  profile: <><circle cx="12" cy="7.3" r="4.4" /><path d="M3.7 19.1c.6-4.4 4.4-6.1 8.3-6.1s7.7 1.7 8.3 6.1c.2 1.3-.8 2.1-2 2.1H5.7c-1.2 0-2.2-.8-2-2.1Z" /></>,
}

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
    { href: "/", label: t("nav.home"), icon: dockIcons.home },
    { href: "/clips", label: t("nav.clips"), icon: dockIcons.clips },
    { href: "/explore", label: t("nav.explore"), icon: dockIcons.explore },
    { href: "/messages", label: t("nav.messages"), icon: dockIcons.chat, badge: unread.messages },
    { href: me.username ? `/${me.username}` : "/settings", label: t("nav.profile"), icon: dockIcons.profile, profile: true },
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
            {item.profile && me.username ? <UserAvatar user={me} size="sm" className="size-6" borderless /> : <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">{item.icon}</svg>}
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

import {
  Bell, Bookmark, Clapperboard, Compass, FolderKanban, House, Settings, User, Users, type LucideIcon,
} from "lucide-react"
import { isMockMode } from "@/lib/env"
import type { MessageKey } from "@/lib/i18n/messages"
import { DraftsNavIcon, MessagesNavIcon, SupportNavIcon, UpdatesNavIcon } from "./navigation-icons"

export type NavItem = {
  href: string
  labelKey: MessageKey
  icon: LucideIcon
  badge?: number
  shortcut?: string
  me?: boolean
}

export const navItems: NavItem[] = [
  { href: "/", labelKey: "nav.home", icon: House, shortcut: "G H" },
  { href: "/projects", labelKey: "nav.projects", icon: FolderKanban },
  { href: "/projects/drafts", labelKey: "nav.drafts", icon: DraftsNavIcon },
  { href: "/messages", labelKey: "nav.messages", icon: MessagesNavIcon, badge: isMockMode ? 3 : undefined, shortcut: "G M" },
  { href: "/communities", labelKey: "nav.communities", icon: Users, shortcut: "G C" },
  { href: "/explore", labelKey: "nav.explore", icon: Compass, shortcut: "G E" },
  { href: "/clips", labelKey: "nav.clips", icon: Clapperboard, shortcut: "G L" },
  { href: "/bookmarks", labelKey: "nav.bookmarks", icon: Bookmark, shortcut: "G B" },
  { href: "/updates", labelKey: "nav.updates", icon: UpdatesNavIcon },
  { href: "/notifications", labelKey: "nav.notifications", icon: Bell, badge: isMockMode ? 4 : undefined, shortcut: "G N" },
  { href: "#", labelKey: "nav.profile", icon: User, shortcut: "G P", me: true },
  { href: "/settings", labelKey: "nav.settings", icon: Settings, shortcut: "G S" },
  { href: "/contact#support", labelKey: "nav.support", icon: SupportNavIcon },
]

export function withMyProfile(items: NavItem[], username: string): NavItem[] {
  return items.map((i) => {
    if (!i.me) return i
    if (!username) return { ...i, href: "#" }
    return { ...i, href: `/${username}` }
  })
}

export function withBadges(items: NavItem[], counts: { messages: number; notifications: number }): NavItem[] {
  if (isMockMode) return items
  return items.map((i) =>
    i.href === "/messages" ? { ...i, badge: counts.messages || undefined } : i.href === "/notifications" ? { ...i, badge: counts.notifications || undefined } : i
  )
}

export function isActive(pathname: string, href: string) {
  if (href === "/projects" && pathname.startsWith("/projects/drafts")) return false
  if (href === "/") return pathname === "/"
  return pathname === href || pathname.startsWith(`${href}/`)
}

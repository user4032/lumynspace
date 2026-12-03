import type { LucideIcon } from "lucide-react"
import { isMockMode } from "@/lib/env"
import type { MessageKey } from "@/lib/i18n/messages"
import {
  BookmarksNavIcon, ChatNavIcon, ClipsNavIcon, CommunitiesNavIcon, DraftsNavIcon, ExploreNavIcon,
  HomeNavIcon, NotificationsNavIcon, ProfileNavIcon, ProjectsNavIcon, SettingsNavIcon, SupportNavIcon, UpdatesNavIcon,
} from "./navigation-icons"

export type NavItem = {
  href: string
  labelKey: MessageKey
  icon: LucideIcon
  badge?: number
  shortcut?: string
  me?: boolean
}

export const navItems: NavItem[] = [
  { href: "/", labelKey: "nav.home", icon: HomeNavIcon, shortcut: "G H" },
  { href: "/projects", labelKey: "nav.projects", icon: ProjectsNavIcon },
  { href: "/projects/drafts", labelKey: "nav.drafts", icon: DraftsNavIcon },
  { href: "/messages", labelKey: "nav.messages", icon: ChatNavIcon, badge: isMockMode ? 3 : undefined, shortcut: "G M" },
  { href: "/communities", labelKey: "nav.communities", icon: CommunitiesNavIcon, shortcut: "G C" },
  { href: "/explore", labelKey: "nav.explore", icon: ExploreNavIcon, shortcut: "G E" },
  { href: "/clips", labelKey: "nav.clips", icon: ClipsNavIcon, shortcut: "G L" },
  { href: "/bookmarks", labelKey: "nav.bookmarks", icon: BookmarksNavIcon, shortcut: "G B" },
  { href: "/updates", labelKey: "nav.updates", icon: UpdatesNavIcon },
  { href: "/notifications", labelKey: "nav.notifications", icon: NotificationsNavIcon, badge: isMockMode ? 4 : undefined, shortcut: "G N" },
  { href: "#", labelKey: "nav.profile", icon: ProfileNavIcon, shortcut: "G P", me: true },
  { href: "/settings", labelKey: "nav.settings", icon: SettingsNavIcon, shortcut: "G S" },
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

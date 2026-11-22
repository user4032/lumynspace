"use client"

import Link from "next/link"
import { Download, LogOut, Newspaper, Info, Settings, Shield, Ticket, User as UserIcon } from "lucide-react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import type { User } from "@/types"
import { UserAvatar } from "@/components/user-avatar"
import { ThemeSwitcher } from "@/components/theme-toggle"
import { LanguageSwitcher } from "@/components/language-switcher"
import { CloseFriendsIcon } from "@/components/icons"
import { isMockMode } from "@/lib/env"
import { viewerActions } from "@/lib/viewer-store"
import { signOut } from "@/lib/actions/auth"
import { clearChatOutbox, listOutbox } from "@/lib/chat-outbox"
import { clearChatDrafts } from "@/lib/chat-drafts"
import { confirm } from "@/components/ui/confirm-dialog"
import { useT } from "@/lib/i18n/context"
import { clearPrivateMediaCache } from "@/lib/media-cache"
import {readRecentLogin,rememberLogin} from "@/lib/recent-login"

export function AccountMenu({ user, showName = false }: { user: User; showName?: boolean }) {
  const t = useT()
  return (
          <DropdownMenu>
            <DropdownMenuTrigger aria-label={user.username ? `Меню акаунта @${user.username}` : "Меню акаунта"} className="ml-1.5 inline-flex max-w-40 items-center gap-2 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <UserAvatar user={user} size="md" className="size-8" />{showName && <span data-account-name className="hidden max-w-28 truncate text-xs font-medium sm:block">{user.name || user.username}</span>}
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64">
              <DropdownMenuLabel className="px-2 py-2">
                <div className="text-sm font-medium text-foreground">{user.name}</div>
                <div className="text-xs font-normal text-muted-foreground">{user.username ? `@${user.username}` : "Акаунт Lumyn"}</div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                <DropdownMenuItem asChild>
                  <Link href={user.username ? `/${user.username}` : "/"}>
                    <UserIcon /> {t("nav.profile")}
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/settings">
                    <Settings /> {t("nav.settings")}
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
                <Link data-desktop-hide href="/welcome">
                  <Info /> {t("nav.about")}
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild><Link data-desktop-hide href="/download"><Download/>Завантажити додаток</Link></DropdownMenuItem>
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
                  void (async () => {
                  const queued = await listOutbox(user.id).catch(() => [])
                  if (queued.length && !await confirm({ title: "Вийти з ненадісланими повідомленнями?", description: `У черзі: ${queued.length}. Після виходу вони будуть прибрані з цього пристрою.`, confirmText: "Прибрати й вийти", cancelText: "Залишитися", destructive: true })) return
                  if(!isMockMode){try{const previous=readRecentLogin(localStorage);rememberLogin({id:user.id,name:user.name,username:user.username,avatarUrl:user.avatarUrl??null,email:previous?.id===user.id?previous.email:""},null)}catch{}}
                  await clearChatOutbox(user.id).catch(() => {})
                  await clearChatDrafts(user.id).catch(() => {})
                  if (!isMockMode) viewerActions.reset()
                  void clearPrivateMediaCache().finally(() => signOut())
                  })()
                }}
              >
                <LogOut /> {t("nav.signOut")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
  )
}

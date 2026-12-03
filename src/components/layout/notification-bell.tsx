"use client"

import Link from "next/link"
import { useEffect, useRef, useState } from "react"
import { Bell } from "lucide-react"
import type { Notification, NotificationType } from "@/types"
import type { MessageKey } from "@/lib/i18n/messages"
import { useI18n } from "@/lib/i18n/context"
import { getRecentNotifications } from "@/lib/actions/notifications"
import { markNotificationsRead } from "@/lib/actions/social"
import { useUnreadCounts, refreshUnread } from "@/hooks/useUnreadCounts"
import { useNow } from "@/hooks/useNow"
import { timeAgoLong } from "@/lib/format"
import { UserAvatar } from "@/components/user-avatar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { cn } from "@/lib/utils"
import { notifications as mockNotifications } from "@/lib/mock-data"
import { isMockMode } from "@/lib/env"
import { toast } from "sonner"

const VERB: Record<NotificationType, MessageKey> = {
  light: "activity.lightVerb",
  like: "activity.likeVerb",
  reply: "activity.replyVerb",
  follow: "activity.followVerb",
  follow_request: "activity.followRequestVerb",
  friend_joined: "activity.friendJoinedVerb",
  repost: "activity.repostVerb",
  mention: "activity.mentionVerb",
  message: "activity.messageVerb",
  frame_expired: "activity.frameExpiredVerb",
}

function notificationHref(notification: Notification) {
  if (notification.type === "frame_expired") return "/settings/frames"
  if (notification.type === "message") return `/messages/${notification.conversationId ?? notification.actor.username}`
  if (notification.postId) return `/post/${notification.postId}`
  return `/${notification.actor.username}`
}

export function NotificationBell() {
  const { locale, t } = useI18n()
  const unread = useUnreadCounts(null)
  const now = useNow()
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState<Notification[]>(isMockMode ? mockNotifications.slice(0, 3) : [])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(false)
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const loadingRef = useRef(false)
  const openedByHover = useRef(false)

  function openPreview(hover: boolean) {
    keepOpen()
    if (open) return
    openedByHover.current = hover
    setOpen(true)
    loadRecent()
  }

  function loadRecent() {
    if (isMockMode || loadingRef.current) return
    loadingRef.current = true
    setLoading(true)
    setError(false)
    void getRecentNotifications()
      .then(result => setItems(result))
      .catch(() => setError(true))
      .finally(() => { loadingRef.current = false; setLoading(false) })
  }

  function delayClose() {
    if (closeTimer.current) clearTimeout(closeTimer.current)
    closeTimer.current = setTimeout(() => setOpen(false), 180)
  }

  function keepOpen() {
    if (closeTimer.current) clearTimeout(closeTimer.current)
  }

  useEffect(() => () => {
    if (closeTimer.current) clearTimeout(closeTimer.current)
  }, [])

  const label = unread.notifications > 0
    ? t("nav.notificationsAriaCount", { count: unread.notifications })
    : t("nav.notificationsAria")

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Link
          href="/notifications"
          aria-label={label}
          aria-expanded={open}
          onPointerEnter={event => { if (event.pointerType !== "touch") openPreview(true) }}
          onPointerLeave={delayClose}
          onKeyDown={event => { if (event.key === "ArrowDown") { event.preventDefault(); openPreview(false) } }}
          className="relative inline-flex size-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Bell className="size-4" />
          {isMockMode && <span className="absolute top-1.5 right-1.5 size-1.5 rounded-full bg-brand ring-2 ring-background" />}
          {unread.notifications > 0 && (
            <span className="absolute -top-0.5 -right-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-brand px-1 font-mono text-[9px] font-semibold text-brand-foreground ring-2 ring-background tabular">
              {unread.notifications > 99 ? "99+" : unread.notifications}
            </span>
          )}
        </Link>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={8}
        className="w-[min(22rem,calc(100vw-1.5rem))] gap-0 overflow-hidden p-0"
        onPointerEnter={keepOpen}
        onPointerLeave={delayClose}
        onFocusCapture={keepOpen}
        onOpenAutoFocus={event => { if (openedByHover.current) event.preventDefault() }}
        onCloseAutoFocus={event => { if (openedByHover.current) event.preventDefault() }}
      >
        <div className="flex items-center justify-between border-b px-3 py-2.5">
          <h2 className="text-sm font-semibold">{t("activity.title")}</h2>
          <Link href="/notifications" onClick={() => setOpen(false)} className="text-xs font-medium text-brand hover:underline">
            {t("notifications.showAll")}
          </Link>
        </div>
        {loading ? (
          <p role="status" className="px-3 py-5 text-center text-sm text-muted-foreground">{t("common.loading")}</p>
        ) : error ? (
          <p role="alert" className="px-3 py-5 text-center text-sm text-destructive">{t("notifications.loadFailed")}</p>
        ) : items.length ? (
          <ul className="divide-y">
            {items.map(item => (
              <li key={item.id}>
                <Link
                  href={notificationHref(item)}
                  onClick={() => {
                    setOpen(false)
                    if (item.read) return
                    void markNotificationsRead([item.id]).then(result => {
                      if (result.ok) void refreshUnread()
                      else toast.error(result.error)
                    })
                    .catch(() => toast.error(t("notifications.readFailed")))
                  }}
                  className={cn("flex items-center gap-3 px-3 py-3 transition-colors hover:bg-muted/60", !item.read && "bg-brand/[0.04]")}
                >
                  <UserAvatar user={item.actor} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm">
                      {item.type === "frame_expired"
                        ? t("notifications.frameExpired")
                        : <><span className="font-medium">{item.actor.name}</span>{" "}{t(VERB[item.type])}</>}
                    </span>
                    {item.preview && <span className="block truncate text-xs text-muted-foreground">{item.preview}</span>}
                  </span>
                  <span className="shrink-0 text-[11px] text-muted-foreground">
                    {now ? timeAgoLong(item.createdAt, now, locale) : ""}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-3 py-5 text-center text-sm text-muted-foreground">{t("notifications.empty")}</p>
        )}
      </PopoverContent>
    </Popover>
  )
}

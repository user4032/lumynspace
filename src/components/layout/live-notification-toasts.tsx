"use client"

import Link from "next/link"
import { useCallback, useEffect, useRef, useState } from "react"
import { X } from "lucide-react"
import type { Notification, NotificationType } from "@/types"
import type { NotificationRow } from "@/types/database"
import type { MessageKey } from "@/lib/i18n/messages"
import { useT } from "@/lib/i18n/context"
import { getNotificationForToast } from "@/lib/actions/notifications"
import { markNotificationsRead } from "@/lib/actions/social"
import { useRealtime } from "@/hooks/useRealtime"
import { refreshUnread } from "@/hooks/useUnreadCounts"
import { useViewer } from "@/lib/viewer-store"
import { usePathname } from "next/navigation"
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

export function LiveNotificationToasts() {
  const t = useT()
  const pathname = usePathname()
  const owner = useViewer(state => state.self?.id ?? "")
  const enabled = useViewer(state => state.calm.liveToasts)
  const [items, setItems] = useState<Notification[]>([])
  const seen = useRef(new Set<string>())
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>())

  const dismiss = useCallback((id: string) => {
    const timer = timers.current.get(id)
    if (timer) clearTimeout(timer)
    timers.current.delete(id)
    setItems(current => current.filter(item => item.id !== id))
  }, [])

  const receive = useCallback(async (row: Pick<NotificationRow, "id" | "conversation_id">) => {
    if (seen.current.has(row.id)) return
    if (row.conversation_id && pathname === `/messages/${row.conversation_id}`) return
    if (seen.current.size >= 100) {
      const oldest = seen.current.values().next().value
      if (oldest) seen.current.delete(oldest)
    }
    seen.current.add(row.id)
    try {
      const notification = await getNotificationForToast(row.id)
      if (!notification || !enabled) return
      setItems(current => [notification, ...current.filter(item => item.id !== notification.id)].slice(0, 3))
      timers.current.set(notification.id, setTimeout(() => dismiss(notification.id), 7000))
    } catch {
      seen.current.delete(row.id)
      toast.error(t("notifications.loadFailed"))
    }
  }, [dismiss, enabled, pathname, t])

  useRealtime<NotificationRow>({
    table: "notifications",
    filter: owner ? `recipient_id=eq.${owner}` : undefined,
    enabled: !isMockMode && enabled && !!owner,
    onInsert: row => { void receive(row) },
  })

  useEffect(() => () => {
    for (const timer of timers.current.values()) clearTimeout(timer)
    timers.current.clear()
  }, [])

  if (!items.length) return null
  return (
    <div className="pointer-events-none fixed inset-x-3 top-16 z-[60] ml-auto grid w-auto max-w-sm gap-2 sm:right-4 sm:left-auto">
      {items.map(item => (
        <div key={item.id} role="status" aria-live="polite" className="pointer-events-auto flex items-start gap-3 rounded-2xl border bg-popover/95 p-3 text-popover-foreground shadow-lg backdrop-blur-xl">
          <Link
            href={notificationHref(item)}
            onClick={() => {
              if (!item.read) void markNotificationsRead([item.id]).then(result => {
                if (result.ok) void refreshUnread()
                else toast.error(result.error)
              }).catch(() => toast.error(t("notifications.readFailed")))
              dismiss(item.id)
            }}
            className="flex min-w-0 flex-1 items-center gap-3 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="size-2 shrink-0 rounded-full bg-brand" />
            <span className="min-w-0">
              <span className="block truncate text-sm font-medium">
                {item.type === "frame_expired" ? t("notifications.frameExpired") : <><span>{item.actor.name}</span>{" "}{t(VERB[item.type])}</>}
              </span>
              {item.preview && <span className="mt-0.5 block truncate text-xs text-muted-foreground">{item.preview}</span>}
            </span>
          </Link>
          <button type="button" aria-label={t("common.close")} onClick={() => dismiss(item.id)} className="shrink-0 rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground">
            <X className="size-4" />
          </button>
        </div>
      ))}
    </div>
  )
}

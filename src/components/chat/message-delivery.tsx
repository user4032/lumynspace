"use client"

import { AlertCircle, Check, CheckCheck, Clock3, Loader2 } from "lucide-react"
import { messageDeliveryState } from "@/lib/chat-read-receipts"
import { useT } from "@/lib/i18n/context"
import { Hint } from "@/components/ui/tooltip"
import type { Message } from "@/types"

export function MessageDelivery({ message, peerReadAt, showRead }: { message: Message; peerReadAt?: string | null; showRead: boolean }) {
  const t = useT()
  const state = messageDeliveryState(message, showRead ? peerReadAt : null)
  const Icon = state === "read" ? CheckCheck : state === "sent" ? Check : state === "failed" ? AlertCircle : state === "sending" ? Loader2 : Clock3
  const label = t(state === "read" ? "chat.deliveryRead" : state === "sent" ? showRead ? "chat.deliveryUnread" : "chat.deliverySent" : state === "failed" ? "chat.deliveryFailed" : state === "sending" ? "chat.deliverySending" : "chat.deliveryQueued")
  return <Hint content={state === "sent" && showRead ? t("chat.deliverySentUnread") : label}><span data-message-delivery={state} aria-label={label} className="inline-flex items-center gap-1 whitespace-nowrap"><Icon aria-hidden className={state === "sending" ? "size-3 shrink-0 animate-spin motion-reduce:animate-none" : "size-3 shrink-0"}/><span>{label}</span></span></Hint>
}

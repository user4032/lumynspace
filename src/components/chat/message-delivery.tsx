"use client"

import { useEffect, useRef } from "react"
import { AlertCircle, Check, CheckCheck, Clock3, Loader2 } from "lucide-react"
import { messageDeliveryState } from "@/lib/chat-read-receipts"
import { useT } from "@/lib/i18n/context"
import { Hint } from "@/components/ui/tooltip"
import type { Message } from "@/types"

export function MessageDelivery({ message, peerReadAt, showRead }: { message: Message; peerReadAt?: string | null; showRead: boolean }) {
  const t = useT()
  const state = messageDeliveryState(message, showRead ? peerReadAt : null)
  const status = useRef<HTMLSpanElement>(null)
  const previous = useRef(state)

  useEffect(() => {
    const changed = previous.current !== state
    previous.current = state
    if (!changed || state !== "read" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const animation = status.current?.animate(
      [{ opacity: 0.5, transform: "scale(.8)" }, { opacity: 1, transform: "scale(1)" }],
      { duration: 200, easing: "cubic-bezier(.22,1,.36,1)" },
    )
    return () => animation?.cancel()
  }, [state])

  const Icon = state === "read" ? CheckCheck : state === "sent" ? Check : state === "failed" ? AlertCircle : state === "sending" ? Loader2 : Clock3
  const label = t(state === "read" ? "chat.deliveryRead" : state === "sent" ? showRead ? "chat.deliveryUnread" : "chat.deliverySent" : state === "failed" ? "chat.deliveryFailed" : state === "sending" ? "chat.deliverySending" : "chat.deliveryQueued")
  return <Hint content={state === "sent" && showRead ? t("chat.deliverySentUnread") : label}><span ref={status} data-message-delivery={state} role="img" aria-label={label} className="inline-flex shrink-0 items-center"><Icon aria-hidden className={state === "sending" ? "size-3 shrink-0 animate-spin motion-reduce:animate-none" : "size-3 shrink-0"}/></span></Hint>
}

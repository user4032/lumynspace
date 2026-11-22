"use client"

import { useEffect, useMemo, useState, type RefObject } from "react"
import { useRealtime } from "@/hooks/useRealtime"
import { getSupabaseBrowserClient } from "@/lib/supabase/client"
import { markConversationRead } from "@/lib/actions/social"
import { messageDeliveryState, newerReadAt, observeChatReads } from "@/lib/chat-read-receipts"
import { isMockMode } from "@/lib/env"
import type { Conversation, Message } from "@/types"

export function useChatReceipts(conversation: Conversation, meId: string, messages: Message[], root: RefObject<HTMLDivElement | null>, persisted: boolean) {
  const [receivedReadAt, setReceivedReadAt] = useState<string | null>(null)
  const peerReadAt = newerReadAt(conversation.peerReadAt, receivedReadAt)
  const direct = persisted && !conversation.group && !conversation.saved
  const latestOutgoing = useMemo(() => messages.filter(m => m.senderId === meId && !m.delivery).reduce<string | null>((latest, message) => newerReadAt(latest, message.createdAt), null), [messages, meId])
  const waitingForRead = Boolean(direct && latestOutgoing && messageDeliveryState({ createdAt: latestOutgoing }, peerReadAt) === "sent")

  useRealtime<{ conversation_id: string; user_id: string; last_read_at: string }>({
    table: "conversation_members", filter: `conversation_id=eq.${conversation.id}`, enabled: !isMockMode && direct,
    onInsert: () => {},
    onUpdate: row => { if (row.conversation_id === conversation.id && row.user_id === conversation.user.id) setReceivedReadAt(current => newerReadAt(current, row.last_read_at)) },
  })

  useEffect(() => {
    if (isMockMode || !direct || !latestOutgoing) return
    const client = getSupabaseBrowserClient()
    if (!client) return
    let disposed = false, running = false
    const refresh = async () => {
      if (disposed || running || document.visibilityState !== "visible" || !navigator.onLine) return
      running = true
      try {
        const { data, error } = await client.from("conversation_members").select("last_read_at").eq("conversation_id", conversation.id).eq("user_id", conversation.user.id).abortSignal(AbortSignal.timeout(10000)).maybeSingle()
        if (!disposed && !error && data) setReceivedReadAt(current => newerReadAt(current, data.last_read_at))
      } catch {} finally { running = false }
    }
    void refresh()
    const timer = waitingForRead ? setInterval(() => void refresh(), 15000) : undefined
    window.addEventListener("online", refresh); window.addEventListener("focus", refresh); document.addEventListener("visibilitychange", refresh)
    return () => { disposed = true; clearInterval(timer); window.removeEventListener("online", refresh); window.removeEventListener("focus", refresh); document.removeEventListener("visibilitychange", refresh) }
  }, [conversation.id, conversation.user.id, direct, latestOutgoing, waitingForRead])

  useEffect(() => {
    if (isMockMode || !persisted || !root.current || !messages.some(message => message.senderId !== meId)) return
    return observeChatReads(root.current, conversation.lastReadAt, id => markConversationRead(conversation.id, id))
  }, [conversation.id, conversation.lastReadAt, meId, messages, persisted, root])

  return peerReadAt
}

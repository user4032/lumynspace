"use client"

import { useEffect, useMemo, useState, type RefObject } from "react"
import { useRealtime } from "@/hooks/useRealtime"
import { getSupabaseBrowserClient } from "@/lib/supabase/client"
import { markConversationRead, syncChatNotifications } from "@/lib/actions/social"
import { refreshUnread } from "@/hooks/useUnreadCounts"
import { canTrustMemberRead, groupPeerReadAt, messageDeliveryState, newerReadAt, observeChatReads, type ChatReadMember } from "@/lib/chat-read-receipts"
import { isMockMode } from "@/lib/env"
import type { Conversation, Message } from "@/types"

const demoReadByChat = new Map<string, string>()

export function useChatReceipts(conversation: Conversation, meId: string, messages: Message[], root: RefObject<HTMLDivElement | null>, persisted: boolean, arrival = 0) {
  const [receivedReadAt, setReceivedReadAt] = useState<string | null>(null)
  const [ownReadAt, setOwnReadAt] = useState<string | null>(null)
  const [unread, setUnread] = useState({ count: conversation.unread, first: conversation.firstUnread ?? null })
  const demoKey = `${meId}:${conversation.id}`
  const [demoReadAt, setDemoReadAt] = useState(() => {
    if (!isMockMode) return null
    const incoming = conversation.messages.filter(message => message.senderId !== meId)
    const initialRead = incoming[incoming.length - conversation.unread - 1]?.createdAt
    return newerReadAt(initialRead, demoReadByChat.get(demoKey))
  })
  const peerReadAt = newerReadAt(conversation.peerReadAt, receivedReadAt)
  const tracksReads = persisted && !conversation.saved
  const isGroup = Boolean(conversation.group)
  const outgoingRows = useMemo(() => messages.filter(m => m.senderId === meId && !m.delivery).map(m => ({ sender_id: m.senderId, created_at: m.createdAt })), [messages, meId])
  const latestOutgoing = useMemo(() => outgoingRows.reduce<string | null>((latest, row) => newerReadAt(latest, row.created_at), null), [outgoingRows])
  const waitingForRead = Boolean(tracksReads && latestOutgoing && messageDeliveryState({ createdAt: latestOutgoing }, peerReadAt) === "sent")
  useEffect(() => {
    if (isMockMode || !persisted || conversation.saved) return
    let active = true, running = false
    const sync = async () => {
      if (!active || running || !navigator.onLine || document.visibilityState !== "visible" || !document.hasFocus()) return
      running = true
      try { const result = await syncChatNotifications(conversation.id); if (active && result.ok) void refreshUnread(true) } catch {} finally { running = false }
    }
    const timer = setTimeout(() => void sync(),300)
    window.addEventListener("focus",sync); window.addEventListener("online",sync); document.addEventListener("visibilitychange",sync)
    return () => { active=false; clearTimeout(timer); window.removeEventListener("focus",sync); window.removeEventListener("online",sync); document.removeEventListener("visibilitychange",sync) }
  },[conversation.id,conversation.saved,persisted])

  useRealtime<ChatReadMember & { conversation_id: string }>({
    table: "conversation_members", filter: `conversation_id=eq.${conversation.id}`, enabled: !isMockMode && persisted,
    onInsert: () => {},
    onUpdate: row => {
      if (row.conversation_id !== conversation.id) return
      if (row.user_id === meId) { setOwnReadAt(current => newerReadAt(current, row.last_read_at)); return }
      if (!tracksReads) return
      if (!isGroup) {
        if (row.user_id !== conversation.user.id) return
        if (!canTrustMemberRead(row, latestOutgoing)) return
        setReceivedReadAt(current => newerReadAt(current, row.last_read_at))
        return
      }
      const readAt = groupPeerReadAt([row], outgoingRows, meId)
      if (readAt) setReceivedReadAt(current => newerReadAt(current, readAt))
    },
  })

  useEffect(() => {
    if (isMockMode || !tracksReads || !latestOutgoing) return
    const client = getSupabaseBrowserClient()
    if (!client) return
    let disposed = false, running = false
    const refresh = async () => {
      if (disposed || running || document.visibilityState !== "visible" || !navigator.onLine) return
      running = true
      try {
        let query = client.from("conversation_members").select("user_id, last_read_at, joined_at").eq("conversation_id", conversation.id).neq("user_id", meId)
        if (!isGroup) query = query.eq("user_id", conversation.user.id)
        const { data, error } = await query.abortSignal(AbortSignal.timeout(10000))
        if (disposed || error || !data) return
        const rows = data as ChatReadMember[]
        if (isGroup) {
          const readAt = groupPeerReadAt(rows, outgoingRows, meId)
          if (readAt) setReceivedReadAt(current => newerReadAt(current, readAt))
        } else {
          for (const row of rows) {
            if (!canTrustMemberRead(row, latestOutgoing)) continue
            setReceivedReadAt(current => newerReadAt(current, row.last_read_at))
          }
        }
      } catch {} finally { running = false }
    }
    void refresh()
    const timer = waitingForRead ? setInterval(() => void refresh(), 4000) : undefined
    window.addEventListener("online", refresh); window.addEventListener("focus", refresh); document.addEventListener("visibilitychange", refresh)
    return () => { disposed = true; clearInterval(timer); window.removeEventListener("online", refresh); window.removeEventListener("focus", refresh); document.removeEventListener("visibilitychange", refresh) }
  }, [conversation.id, conversation.user.id, meId, tracksReads, isGroup, latestOutgoing, outgoingRows, waitingForRead])

  const newestIncoming = useMemo(() => messages.filter(message => message.senderId !== meId).reduce<string | null>((at, message) => newerReadAt(at, message.createdAt), null), [messages, meId])
  const hasUnread = unread.count > 0
  useEffect(() => {
    if (isMockMode || !persisted || conversation.saved) return
    const client = getSupabaseBrowserClient()
    if (!client) return
    let active = true, running = false
    const refresh = async () => {
      if (!active || running || !navigator.onLine || document.visibilityState !== "visible") return
      running = true
      try {
        const member = await client.from("conversation_members").select("last_read_at").eq("conversation_id", conversation.id).eq("user_id", meId).abortSignal(AbortSignal.timeout(10000)).maybeSingle()
        if (!member.data || member.error || !active) return
        const at = member.data.last_read_at
        const [count, first] = await Promise.all([
          client.from("messages").select("id", { count: "exact", head: true }).eq("conversation_id", conversation.id).neq("sender_id", meId).gt("created_at", at).abortSignal(AbortSignal.timeout(10000)),
          client.from("messages").select("id,created_at").eq("conversation_id", conversation.id).neq("sender_id", meId).gt("created_at", at).order("created_at").order("id").limit(1).abortSignal(AbortSignal.timeout(10000)).maybeSingle(),
        ])
        if (active && !count.error && !first.error) { setUnread({ count: count.count ?? 0, first: first.data ? { id: first.data.id, createdAt: first.data.created_at } : null }); window.dispatchEvent(new CustomEvent("lumyn:chat-unread", { detail: { owner: meId, conversation: conversation.id, count: count.count ?? 0 } })) }
      } catch {} finally { running = false }
    }
    const initial = setTimeout(() => void refresh(), 150), timer = hasUnread ? setInterval(() => void refresh(), 15000) : undefined
    window.addEventListener("online", refresh); window.addEventListener("focus", refresh); document.addEventListener("visibilitychange", refresh)
    return () => { active = false; clearTimeout(initial); clearInterval(timer); window.removeEventListener("online", refresh); window.removeEventListener("focus", refresh); document.removeEventListener("visibilitychange", refresh) }
  }, [conversation.id, conversation.saved, persisted, meId, ownReadAt, newestIncoming, arrival, hasUnread])

  useEffect(() => {
    if (isMockMode || !persisted || !root.current || !messages.some(message => message.senderId !== meId)) return
    return observeChatReads(root.current, conversation.lastReadAt, async id => { const result = await markConversationRead(conversation.id, id); if (result.ok) { setOwnReadAt(current => newerReadAt(current, messages.find(message => message.id === id)?.createdAt)); void refreshUnread(true) } return result })
  }, [conversation.id, conversation.lastReadAt, meId, messages, persisted, root])

  useEffect(() => {
    if (!isMockMode || conversation.saved || !root.current) return
    return observeChatReads(root.current, demoReadAt ?? undefined, async id => {
      const message = messages.find(item => item.id === id)
      if (!message) return { ok: false }
      demoReadByChat.set(demoKey, message.createdAt)
      setDemoReadAt(message.createdAt)
      return { ok: true }
    })
  }, [conversation.saved, demoKey, demoReadAt, messages, root])

  if (isMockMode) {
    const incoming = conversation.saved ? [] : messages.filter(message => message.senderId !== meId && messageDeliveryState(message, demoReadAt) !== "read")
    return { peerReadAt, unreadCount: incoming.length, firstUnread: incoming[0] ?? null }
  }
  return { peerReadAt, unreadCount: conversation.saved ? 0 : unread.count, firstUnread: unread.first }
}

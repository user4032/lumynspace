"use client"

import { createContext, useCallback, useContext, useEffect, useRef, useState, useSyncExternalStore } from "react"
import { claimOutbox, emitOutboxSent, enqueueOutbox, listOutbox, observeOutbox, updateOutbox, type OutboxItem, type OutboxSent } from "@/lib/chat-outbox"
import { sendMessage, startDirectConversation } from "@/lib/actions/social"
import { getSupabaseBrowserClient } from "@/lib/supabase/client"
import { uploadChatFile } from "@/lib/chat-files"
import { isMockMode } from "@/lib/env"
import { toast } from "sonner"

type Context = { items: OutboxItem[]; online: boolean; enqueue: (item: OutboxItem) => Promise<void>; retry: (id: string) => Promise<void>; cancel: (id: string) => Promise<void> }
const OutboxContext = createContext<Context | null>(null)
export function useChatOutbox() { return useContext(OutboxContext) }
function observeConnection(listener: () => void) { window.addEventListener("online", listener); window.addEventListener("offline", listener); return () => { window.removeEventListener("online", listener); window.removeEventListener("offline", listener) } }
async function deadline<T>(operation: Promise<T>, milliseconds = 60000): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  try { return await Promise.race([operation, new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("Не вдалося підтвердити надсилання. Повторимо спробу")), milliseconds) })]) }
  finally { clearTimeout(timer) }
}

export function ChatOutboxProvider({ ownerId, children }: { ownerId: string; children: React.ReactNode }) {
  const [items, setItems] = useState<OutboxItem[]>([])
  const online = useSyncExternalStore(observeConnection, () => navigator.onLine, () => true)
  const [wake, setWake] = useState(0)
  const running = useRef(false)
  const stopped = useRef(false)
  const lease = useRef("")
  const generation = useRef(0)
  const refresh = useCallback(async () => { const current = generation.current; try { const rows = await listOutbox(ownerId); if (!stopped.current && current === generation.current) setItems(rows) } catch {} }, [ownerId])

  useEffect(() => {
    stopped.current = false
    const current = ++generation.current
    lease.current = crypto.randomUUID()
    const connection = () => setWake(v => v + 1)
    void listOutbox(ownerId).then(rows => { if (!stopped.current && current === generation.current) { setItems(rows); setWake(v => v + 1) } }).catch(() => {})
    const stop = observeOutbox(() => { void refresh(); setWake(v => v + 1) })
    const client = getSupabaseBrowserClient()
    const subscription = client?.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT" || session && session.user.id !== ownerId) { stopped.current = true; generation.current++; setItems([]) }
    })
    window.addEventListener("online", connection)
    window.addEventListener("offline", connection)
    window.addEventListener("focus", connection)
    return () => { stopped.current = true; generation.current = current + 1; stop(); subscription?.data.subscription.unsubscribe(); window.removeEventListener("online", connection); window.removeEventListener("offline", connection); window.removeEventListener("focus", connection) }
  }, [ownerId, refresh])

  useEffect(() => { if (!items.length) return; const timer = setInterval(() => setWake(v => v + 1), 5000); return () => clearInterval(timer) }, [items.length])

  useEffect(() => {
    if (!online || stopped.current || running.current || !items.some(item=>item.status!=="failed" && item.nextAttempt<=Date.now() && (item.status!=="sending" || (item.leaseUntil??0)<=Date.now()))) return
    const current = generation.current
    running.current = true
    void (async () => {
      try {
        for (;;) {
          if (stopped.current || current !== generation.current || !navigator.onLine) break
          const client = getSupabaseBrowserClient()
          if (!isMockMode) { const claims = await client?.auth.getClaims(); if (claims?.data?.claims?.sub !== ownerId) break }
          const item = await claimOutbox(ownerId, lease.current)
          if (!item) break
          const owned = (row: OutboxItem) => row.lease === item.lease
          const keepAlive = setInterval(() => { void updateOutbox(ownerId, item.id, row => owned(row) ? { ...row, leaseUntil: Date.now() + 30000 } : undefined).catch(() => {}) }, 10000)
          try {
            let target = item.conversationId
            if (!target) {
              const started = await deadline(startDirectConversation(item.recipientId, ownerId))
              if (!started.ok || !started.data) throw new Error(started.ok ? "Не вдалося відкрити розмову" : started.error)
              target = started.data
              await updateOutbox(ownerId, item.id, row => owned(row) ? { ...row, conversationId: target } : undefined)
            }
            const attachments = [...item.attachments]
            for (const file of item.files) {
              const uploaded = await deadline(uploadChatFile(target, new File([file.blob], file.name, { type: file.type }), { duration: file.duration, uploadId: `${item.id}-${file.id}`, expectedOwner: ownerId }), 120000)
              if (!uploaded.ok) throw new Error(uploaded.error)
              attachments.push(uploaded.attachment)
            }
            if (stopped.current || current !== generation.current) break
            const result = await deadline(sendMessage(target, item.content, attachments, item.replyTo, undefined, item.id, ownerId))
            if (!result.ok) {
              await updateOutbox(ownerId, item.id, row => owned(row) ? { ...row, status: result.retryable ? "queued" : "failed", nextAttempt: Date.now() + Math.min(120000, 3000 * 2 ** Math.min(item.attempts, 5)), lease: undefined, leaseUntil: undefined, error: result.error } : undefined)
              continue
            }
            const removed = await updateOutbox(ownerId, item.id, row => owned(row) ? null : undefined)
            if (removed && !stopped.current && current === generation.current) {
              const detail: OutboxSent = { ownerId, recipientId: item.recipientId, conversationId: target, message: { id: result.data || item.id, senderId: ownerId, content: item.content, createdAt: result.mock ? item.createdAt : new Date().toISOString(), attachments, replyTo: item.replyTo }, mock: result.mock }
              emitOutboxSent(detail)
            }
          } catch (error) {
            const failed = item.attempts >= 10
            await updateOutbox(ownerId, item.id, row => owned(row) ? { ...row, status: failed ? "failed" : "queued", nextAttempt: Date.now() + Math.min(120000, 3000 * 2 ** Math.min(item.attempts, 5)), lease: undefined, leaseUntil: undefined, error: failed && error instanceof Error ? error.message : "Очікує з’єднання. Повторимо надсилання" } : undefined)
          } finally { clearInterval(keepAlive); await updateOutbox(ownerId, item.id, row => owned(row) && row.status === "sending" ? { ...row, status: "queued", lease: undefined, leaseUntil: undefined } : undefined).catch(() => {}) }
        }
      } finally { running.current = false; await refresh() }
    })().catch(() => { running.current = false })
  }, [online, ownerId, wake, refresh, items])

  const enqueue = useCallback(async (item: OutboxItem) => { if (item.ownerId !== ownerId || stopped.current) throw new Error("Акаунт змінився. Увійдіть знову"); await enqueueOutbox(item); await refresh(); setWake(v => v + 1) }, [ownerId, refresh])
  const retry = useCallback(async (id: string) => { await updateOutbox(ownerId, id, row => row.status === "sending" && (row.leaseUntil ?? 0) > Date.now() ? undefined : { ...row, status: "queued", attempts: 0, nextAttempt: 0, error: undefined, lease: undefined, leaseUntil: undefined }); setWake(v => v + 1) }, [ownerId])
  const cancel = useCallback(async (id: string) => {
    let removed: OutboxItem | undefined
    await updateOutbox(ownerId, id, row => { if(row.status === "sending" && (row.leaseUntil ?? 0) > Date.now()) return; removed = row; return null })
    if (removed) toast("Прибрано з черги", { duration: 8000, action: { label: "Повернути", onClick: () => {
      if (stopped.current || !removed) return
      const restored = { ...removed, status: "queued" as const, nextAttempt: 0, lease: undefined, leaseUntil: undefined }
      void enqueueOutbox(restored).then(async () => {
        if (stopped.current) { await updateOutbox(ownerId, restored.id, () => null); return }
        setWake(value => value + 1)
      }).catch(() => toast.error("Не вдалося повернути повідомлення"))
    } } })
  }, [ownerId])
  return <OutboxContext value={{ items, online, enqueue, retry, cancel }}>{children}</OutboxContext>
}

import type { ChatAttachment, Message } from "@/types"

export type OutboxFile = { id: string; blob: Blob; name: string; type: string; duration?: number }
export type OutboxItem = {
  id: string; ownerId: string; conversationId: string | null; recipientId: string; content: string; replyTo: string | null;
  attachments: ChatAttachment[]; files: OutboxFile[]; createdAt: string; status: "queued" | "sending" | "failed";
  attempts: number; nextAttempt: number; error?: string; lease?: string; leaseUntil?: number
}
export type OutboxSent = { ownerId: string; conversationId: string; recipientId: string; message: Message; mock?: boolean }
export const OUTBOX_CHANGE = "lumyn:chat-outbox-change"
export const OUTBOX_SENT = "lumyn:chat-outbox-sent"
const DATABASE = "lumyn-chat-outbox-v1"
const STORE = "messages"
let broadcast: BroadcastChannel | undefined
let instanceId: string | undefined
function sourceId() { return instanceId ??= crypto.randomUUID() }
function publish(data: object) {
  if (typeof BroadcastChannel === "undefined") return
  if (!broadcast) broadcast = new BroadcastChannel(DATABASE)
  broadcast.postMessage({ ...data, source: sourceId() })
}

function notify() {
  if (typeof window === "undefined") return
  window.dispatchEvent(new Event(OUTBOX_CHANGE))
  publish({ type: "changed" })
}

export function emitOutboxSent(detail: OutboxSent) { window.dispatchEvent(new CustomEvent(OUTBOX_SENT, { detail })); publish({ type: "sent", detail }) }

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") { reject(new Error("Цей браузер не підтримує локальну чергу повідомлень")); return }
    const request = indexedDB.open(DATABASE, 1)
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: "id" }).createIndex("owner", "ownerId")
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(new Error("Не вдалося відкрити локальну чергу повідомлень"))
    request.onblocked = () => reject(new Error("Закрийте старі вкладки Lumyn і спробуйте ще раз"))
  })
}

export async function listOutbox(ownerId: string): Promise<OutboxItem[]> {
  const db = await open()
  try {
    return await new Promise((resolve, reject) => {
      const request = db.transaction(STORE).objectStore(STORE).index("owner").getAll(ownerId)
      request.onsuccess = () => resolve((request.result as OutboxItem[]).sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id)))
      request.onerror = () => reject(new Error("Не вдалося прочитати чергу повідомлень"))
    })
  } finally { db.close() }
}

export async function enqueueOutbox(item: OutboxItem) {
  if (!item.ownerId || item.content.length > 4000 || item.files.length + item.attachments.length > 10 || item.files.some(f => f.blob.size > 25 * 1024 * 1024)) throw new Error("Перевірте текст і розмір вкладень")
  const db = await open()
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite"), store = tx.objectStore(STORE)
      let reason = "Не вдалося зберегти повідомлення на пристрої. Текст залишився в редакторі"
      const request = store.index("owner").getAll(item.ownerId)
      request.onsuccess = () => {
        try {
        const existing = request.result as OutboxItem[]
        const size = [...existing.filter(row => row.id !== item.id), item].reduce((sum, row) => sum + row.files.reduce((bytes, file) => bytes + file.blob.size, 0), 0)
        if (existing.length >= 100 || size > 100 * 1024 * 1024) { reason = "Черга заповнена. Надішліть або приберіть попередні повідомлення"; tx.abort(); return }
        const latest = Math.max(0, ...existing.map(row => Date.parse(row.createdAt)))
        store.add({ ...item, createdAt: new Date(Math.max(Date.parse(item.createdAt), latest + 1)).toISOString() })
        } catch { tx.abort() }
      }
      tx.oncomplete = () => resolve()
      tx.onabort = tx.onerror = () => reject(new Error(reason))
    })
  } finally { db.close() }
  notify()
}

export async function updateOutbox(ownerId: string, id: string, update: (item: OutboxItem) => OutboxItem | null | undefined): Promise<boolean> {
  const db = await open()
  let changed = false
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite"), store = tx.objectStore(STORE), request = store.get(id)
      request.onsuccess = () => {
        const current = request.result as OutboxItem | undefined
        if (!current || current.ownerId !== ownerId) return
        const next = update(current)
        if (next === undefined) return
        if (next === null) store.delete(id)
        else store.put({ ...next, ownerId, id })
        changed = true
      }
      tx.oncomplete = () => resolve()
      tx.onabort = tx.onerror = () => reject(new Error("Не вдалося оновити чергу повідомлень"))
    })
  } finally { db.close() }
  if (changed) notify()
  return changed
}

export async function claimOutbox(ownerId: string, lease: string, now = Date.now()): Promise<OutboxItem | null> {
  const db = await open()
  let picked: OutboxItem | null = null
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite"), store = tx.objectStore(STORE), request = store.index("owner").getAll(ownerId)
      request.onsuccess = () => {
        const rows = (request.result as OutboxItem[]).sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id))
        const seen = new Set<string>()
        for (const item of rows) {
          if (item.status === "failed") continue
          const key = item.conversationId || item.recipientId
          if (seen.has(key)) continue
          seen.add(key)
          if (item.nextAttempt > now || item.status === "sending" && (item.leaseUntil ?? 0) > now) continue
          picked = { ...item, status: "sending", lease, leaseUntil: now + 30000, attempts: item.attempts + 1, error: undefined }
          store.put(picked)
          break
        }
      }
      tx.oncomplete = () => resolve()
      tx.onabort = tx.onerror = () => reject(new Error("Не вдалося відкрити повідомлення для надсилання"))
    })
  } finally { db.close() }
  if (picked) notify()
  return picked
}

export async function clearChatOutbox(ownerId?: string) {
  if (ownerId === "") return
  const db = await open()
  try { await new Promise<void>((resolve, reject) => { const tx = db.transaction(STORE, "readwrite"), store = tx.objectStore(STORE); if (ownerId) { const keys = store.index("owner").getAllKeys(ownerId); keys.onsuccess = () => keys.result.forEach(key => store.delete(key)) } else store.clear(); tx.oncomplete = () => resolve(); tx.onerror = () => reject(tx.error) }) }
  finally { db.close() }
  notify()
}

export function observeOutbox(listener: () => void) {
  window.addEventListener(OUTBOX_CHANGE, listener)
  const channel = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel(DATABASE) : null
  if (channel) channel.onmessage = event => { if (event.data?.source === sourceId()) return; if (event.data?.type === "sent" && event.data.detail?.ownerId && event.data.detail?.message?.id) window.dispatchEvent(new CustomEvent(OUTBOX_SENT, { detail: event.data.detail })); listener() }
  return () => { window.removeEventListener(OUTBOX_CHANGE, listener); channel?.close() }
}

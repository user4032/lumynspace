import { draftKey, readDeviceDraft, writeDeviceDraft } from "./device-drafts"
import type { Conversation, Message } from "@/types"
import type { OutboxFile } from "./chat-outbox"

export type ChatDraft = { text: string; reply: Message | null; files: OutboxFile[]; stamp: number }
type DraftHint = { text: string; reply: Message | null; fileIds: string[]; stamp: number }
const DATABASE = "lumyn-chat-drafts-v1"
const generations = new Map<string, number>()
export const CHAT_DRAFT_CHANGED = "lumyn:chat-draft-changed"
export const chatDraftGeneration = (owner: string) => generations.get(owner) ?? 0
export const emptyChatDraft = (): ChatDraft => ({ text: "", reply: null, files: [], stamp: 0 })
export function chatDraftScope(conversation: Conversation) { return conversation.saved ? "saved" : conversation.group ? `group:${conversation.id}` : `dm:${conversation.user.id}` }
function validHint(value: unknown): value is DraftHint {
  if (!value || typeof value !== "object") return false
  const v = value as DraftHint
  return typeof v.text === "string" && v.text.length <= 4000 && Number.isFinite(v.stamp) && Array.isArray(v.fileIds) && v.fileIds.length <= 10 && v.fileIds.every(id => typeof id === "string") && (v.reply === null || typeof v.reply?.id === "string" && typeof v.reply.content === "string" && typeof v.reply.senderId === "string" && typeof v.reply.createdAt === "string")
}
export function readChatDraftHint(owner: string, scope: string): DraftHint | null {
  if (typeof window === "undefined") return null
  try { return readDeviceDraft(window.localStorage, owner, `chat:${scope}`, validHint)?.value ?? null } catch { return null }
}
export function writeChatDraftHint(owner: string, scope: string, draft: ChatDraft) {
  let saved = false
  if ((readChatDraftHint(owner, scope)?.stamp ?? 0) > draft.stamp) return true
  try { saved = writeDeviceDraft(window.localStorage, owner, `chat:${scope}`, { text: draft.text, reply: draft.reply, fileIds: draft.files.map(f => f.id), stamp: draft.stamp }, null) } catch {}
  window.dispatchEvent(new window.Event(CHAT_DRAFT_CHANGED))
  return saved
}
function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") { reject(new Error("Чернетки недоступні")); return }
    const request = indexedDB.open(DATABASE, 1)
    let expired = false
    const timeout = setTimeout(() => { expired = true; reject(new Error("Сховище чернеток не відповідає")) }, 2000)
    request.onupgradeneeded = () => request.result.createObjectStore("drafts", { keyPath: "id" }).createIndex("owner", "owner")
    request.onsuccess = () => { clearTimeout(timeout); if (expired) request.result.close(); else resolve(request.result) }
    request.onerror = request.onblocked = () => { expired = true; clearTimeout(timeout); reject(new Error("Не вдалося відкрити чернетки")) }
  })
}
export async function readChatDraft(owner: string, scope: string): Promise<ChatDraft> {
  let hint = readChatDraftHint(owner, scope)
  let stored: ChatDraft | undefined
  try {
    const db = await open()
    try { stored = await new Promise((resolve, reject) => { const r = db.transaction("drafts").objectStore("drafts").get(`${owner}:${scope}`); r.onsuccess = () => resolve(r.result?.value); r.onerror = reject }) } finally { db.close() }
  } catch {}
  hint = readChatDraftHint(owner, scope) ?? hint
  if (stored && (!Array.isArray(stored.files) || !stored.files.every(file => file && typeof file.id === "string" && file.blob instanceof Blob && typeof file.name === "string" && typeof file.type === "string") || !validHint({ ...stored, fileIds: stored.files.map(file => file.id) }) || Date.now() - stored.stamp > 30 * 86400000)) stored = undefined
  if (hint && hint.stamp >= (stored?.stamp ?? 0)) return { text: hint.text, reply: hint.reply, files: (stored?.files ?? []).filter(file => hint.fileIds.includes(file.id)), stamp: hint.stamp }
  return stored ?? emptyChatDraft()
}
export async function writeChatDraft(owner: string, scope: string, value: ChatDraft) {
  const generation = generations.get(owner) ?? 0, db = await open()
  try {
    if (generation !== (generations.get(owner) ?? 0)) return
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("drafts", "readwrite"), store = tx.objectStore("drafts"), id = `${owner}:${scope}`
      const all = store.index("owner").getAll(owner)
      all.onsuccess = () => {
        const rows = (all.result as { id: string; value: ChatDraft }[]).filter(row => { const keep = row.value && Array.isArray(row.value.files) && Date.now() - row.value.stamp < 30 * 86400000; if (!keep) store.delete(row.id); return keep })
        if ((rows.find(row => row.id === id)?.value.stamp ?? 0) > value.stamp) return
        const bytes = [...rows.filter(row => row.id !== id).map(row => row.value), value].reduce((sum, draft) => sum + draft.files.reduce((size, file) => size + file.blob.size, 0), 0)
        if (bytes > 100 * 1024 * 1024) { tx.abort(); return }
        store.put({ id, owner, value })
      }
      tx.oncomplete = () => resolve()
      tx.onerror = tx.onabort = () => reject(new Error("Не вдалося зберегти чернетку з вкладеннями"))
    })
  } finally { db.close() }
}
export async function clearChatDrafts(owner: string) {
  generations.set(owner, (generations.get(owner) ?? 0) + 1)
  try { const prefixes = [draftKey(owner, "chat:"), draftKey(owner, "chat-forward:")]; for (const key of Object.keys(window.localStorage)) if (prefixes.some(prefix => key.startsWith(prefix))) window.localStorage.removeItem(key) } catch {}
  if (typeof window !== "undefined") window.dispatchEvent(new window.Event(CHAT_DRAFT_CHANGED))
  const db = await open()
  try { await new Promise<void>((resolve, reject) => { const tx = db.transaction("drafts", "readwrite"), store = tx.objectStore("drafts"), keys = store.index("owner").getAllKeys(owner); keys.onsuccess = () => keys.result.forEach(key => store.delete(key)); tx.oncomplete = () => resolve(); tx.onerror = () => reject(tx.error) }) } finally { db.close() }
}

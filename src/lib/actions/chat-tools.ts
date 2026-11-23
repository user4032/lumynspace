"use server"

import { createHash } from "node:crypto"
import { getSupabaseServerClient } from "@/lib/supabase/server"
import { conversations as mockConversations } from "@/lib/mock-data"
import { chatUuid, escapedChatSearch, mapChatMessage, validChatSearch, type ChatSearch, type ToolResult } from "@/lib/chat-message-tools"
import type { Message } from "@/types"
import type { MessageRow } from "@/types/database"
import { copyChatMessage } from "@/lib/chat-message-copy"
import { deleteMessage, sendMessage } from "./social"
import { validChatCursor, type ChatCursor, type ChatHistoryPage } from "@/lib/chat-history"

export async function loadChatHistory(conversationId: string, cursor: ChatCursor, direction: "before" | "after"): Promise<ToolResult<ChatHistoryPage>> {
  if (!["before", "after"].includes(direction)) return { ok: false, error: "Некоректний напрямок історії" }
  const client = await getSupabaseServerClient()
  if (!client) {
    const rows = mockConversations.find(c => c.id === conversationId)?.messages ?? [], index = rows.findIndex(m => m.id === cursor.id)
    return { ok: true, data: { messages: index < 0 ? [] : direction === "before" ? rows.slice(Math.max(0, index - 50), index) : rows.slice(index + 1, index + 51), more: false } }
  }
  if (!chatUuid.test(conversationId) || !validChatCursor(cursor)) return { ok: false, error: "Некоректна позиція історії" }
  const before = direction === "before", compare = before ? "lt" : "gt"
  const result = await client.from("messages").select("*").eq("conversation_id", conversationId)
    .or(`created_at.${compare}.${cursor.at},and(created_at.eq.${cursor.at},id.${compare}.${cursor.id})`)
    .order("created_at", { ascending: !before }).order("id", { ascending: !before }).limit(51)
  if (result.error) return { ok: false, error: "Не вдалося завантажити історію" }
  const rows = (result.data ?? []).slice(0, 50).map(row => mapChatMessage(row as unknown as Record<string, unknown>))
  return { ok: true, data: { messages: before ? rows.reverse() : rows, more: (result.data?.length ?? 0) > 50 } }
}

export async function getSavedConversation(): Promise<ToolResult<string>> {
  const client = await getSupabaseServerClient()
  if (!client) return { ok: true, data: "saved" }
  const result = await client.rpc("get_saved_conversation")
  return result.error || typeof result.data !== "string" ? { ok: false, error: "Не вдалося відкрити «Збережене»" } : { ok: true, data: result.data }
}

export async function searchChatMessages(conversationId: string, filters: ChatSearch): Promise<ToolResult<{ messages: Message[]; more: boolean }>> {
  if (!validChatSearch(filters)) return { ok: false, error: "Перевірте параметри пошуку" }
  const client = await getSupabaseServerClient()
  if (!client) {
    const rows = mockConversations.find(c => c.id === conversationId)?.messages ?? []
    return { ok: true, data: { messages: rows.filter(m => m.content.toLowerCase().includes(filters.query.trim().toLowerCase()) && (filters.kind === "all" || m.attachments?.some(a => a.kind === filters.kind)) && (!filters.from || m.createdAt >= filters.from) && (!filters.until || m.createdAt < filters.until)).slice().reverse(), more: false } }
  }
  if (!chatUuid.test(conversationId)) return { ok: false, error: "Спочатку почніть розмову" }
  let query = client.from("messages").select("*").eq("conversation_id", conversationId)
  if (filters.query.trim()) query = query.ilike("content", `%${escapedChatSearch(filters.query.trim())}%`)
  if (filters.kind !== "all") query = query.contains("attachments", [{ kind: filters.kind }])
  if (filters.from) query = query.gte("created_at", filters.from)
  if (filters.until) query = query.lt("created_at", filters.until)
  if (filters.cursor) query = query.or(`created_at.lt.${filters.cursor.at},and(created_at.eq.${filters.cursor.at},id.lt.${filters.cursor.id})`)
  const result = await query.order("created_at", { ascending: false }).order("id", { ascending: false }).limit(41)
  if (result.error) return { ok: false, error: "Не вдалося виконати пошук. Спробуйте ще раз" }
  const rows = result.data ?? []
  return { ok: true, data: { messages: rows.slice(0, 40).map(row => mapChatMessage(row as unknown as Record<string, unknown>)), more: rows.length > 40 } }
}

export async function loadMessageContext(conversationId: string, messageId?: string): Promise<ToolResult<Message[]>> {
  const client = await getSupabaseServerClient()
  if (!client) return { ok: true, data: mockConversations.find(c => c.id === conversationId)?.messages ?? [] }
  if (!chatUuid.test(conversationId) || messageId && !chatUuid.test(messageId)) return { ok: false, error: "Повідомлення недоступне" }
  if (!messageId) {
    const result = await client.from("messages").select("*").eq("conversation_id", conversationId).order("created_at", { ascending: false }).order("id", { ascending: false }).limit(200)
    return result.error ? { ok: false, error: "Не вдалося завантажити повідомлення" } : { ok: true, data: (result.data ?? []).reverse().map(row => mapChatMessage(row as unknown as Record<string, unknown>)) }
  }
  const pivot = await client.from("messages").select("created_at").eq("conversation_id", conversationId).eq("id", messageId).maybeSingle()
  if (!pivot.data || pivot.error) return { ok: false, error: "Повідомлення видалене або більше недоступне" }
  const at = pivot.data.created_at
  const [before, after] = await Promise.all([
    client.from("messages").select("*").eq("conversation_id", conversationId).or(`created_at.lt.${at},and(created_at.eq.${at},id.lte.${messageId})`).order("created_at", { ascending: false }).order("id", { ascending: false }).limit(51),
    client.from("messages").select("*").eq("conversation_id", conversationId).or(`created_at.gt.${at},and(created_at.eq.${at},id.gt.${messageId})`).order("created_at").order("id").limit(50),
  ])
  if (before.error || after.error) return { ok: false, error: "Не вдалося завантажити фрагмент історії" }
  return { ok: true, data: [...(before.data ?? []).reverse(), ...(after.data ?? [])].map(row => mapChatMessage(row as unknown as Record<string, unknown>)) }
}

export async function listMessagePins(conversationId: string): Promise<ToolResult<Message[]>> {
  const client = await getSupabaseServerClient()
  if (!client) return { ok: true, data: [] }
  if (!chatUuid.test(conversationId)) return { ok: true, data: [] }
  const pins = await client.from("message_pins").select("message_id,created_at").eq("conversation_id", conversationId).order("created_at", { ascending: false }).limit(10)
  if (pins.error) return { ok: false, error: "Не вдалося завантажити закріплені повідомлення" }
  const ids = (pins.data as unknown as { message_id: string }[] ?? []).map(p => p.message_id)
  if (!ids.length) return { ok: true, data: [] }
  const rows = await client.from("messages").select("*").eq("conversation_id", conversationId).in("id", ids)
  if (rows.error) return { ok: false, error: "Закріплені повідомлення недоступні" }
  const byId = new Map((rows.data ?? []).map(row => [row.id, mapChatMessage(row as unknown as Record<string, unknown>)]))
  return { ok: true, data: ids.flatMap(id => byId.get(id) ?? []) }
}

export async function setMessagePin(messageId: string, on: boolean): Promise<ToolResult<null>> {
  if (!chatUuid.test(messageId)) return { ok: false, error: "Повідомлення ще не надіслане" }
  const client = await getSupabaseServerClient()
  if (!client) return { ok: true, data: null }
  const result = await client.rpc("set_message_pin", { p_message: messageId, p_on: on })
  return result.error ? { ok: false, error: result.error.code === "22023" ? "У розмові вже закріплено 10 повідомлень" : "Не вдалося змінити закріплення. У групі це може зробити власник" } : { ok: true, data: null }
}

export async function saveMessageToSelf(messageId: string): Promise<ToolResult<string>> {
  if (!chatUuid.test(messageId)) return { ok: false, error: "Повідомлення ще не надіслане" }
  const client = await getSupabaseServerClient()
  if (!client) return { ok: true, data: "saved" }
  const { data } = await client.auth.getClaims()
  const me = data?.claims?.sub
  if (!me) return { ok: false, error: "Увійдіть, щоб зберегти повідомлення" }
  const source = await client.from("messages").select("*").eq("id", messageId).maybeSingle()
  if (!source.data || source.error) return { ok: false, error: "Повідомлення недоступне" }
  const target = await getSavedConversation()
  if (!target.ok) return target
  if (source.data.conversation_id === target.data) return { ok: true, data: target.data }
  const hash = createHash("sha256").update(`saved-message:${me}:${messageId}`).digest("hex")
  const id = `${hash.slice(0,8)}-${hash.slice(8,12)}-5${hash.slice(13,16)}-a${hash.slice(17,20)}-${hash.slice(20,32)}`
  const existing = await client.from("messages").select("id").eq("id", id).eq("conversation_id", target.data).eq("sender_id", me).maybeSingle()
  if (existing.data) return { ok: true, data: target.data }
  const message = mapChatMessage(source.data as unknown as Record<string, unknown>)
  const copied = await copyChatMessage(client, message, { conversationId: source.data.conversation_id, senderId: source.data.sender_id }, { conversationId: target.data, ownerId: me }, messageId, "saved")
  if (!copied.ok) return copied
  const inserted = await client.from("messages").insert({ id, conversation_id: target.data, sender_id: me, ...copied.data } as never)
  return inserted.error && inserted.error.code !== "23505" ? { ok: false, error: "Не вдалося зберегти повідомлення" } : { ok: true, data: target.data }
}

export type ChatBatchResult = { completed: string[]; failed: { id: string; error: string }[]; targetId?: string }

async function batchSource(conversationId: string, ids: string[], expectedOwner: string) {
  if (!Array.isArray(ids) || !ids.length || ids.length > 20 || new Set(ids).size !== ids.length || ids.some(id => typeof id !== "string")) return { ok: false as const, error: "Виберіть від 1 до 20 повідомлень" }
  const client = await getSupabaseServerClient()
  if (!client) return { ok: true as const, client: null, me: expectedOwner, rows: [] }
  if (!chatUuid.test(conversationId) || !ids.every(id => chatUuid.test(id))) return { ok: false as const, error: "Повідомлення ще не надіслані" }
  const { data } = await client.auth.getClaims(), me = data?.claims?.sub
  if (!me || me !== expectedOwner) return { ok: false as const, error: "Акаунт змінився. Увійдіть знову" }
  const member = await client.from("conversation_members").select("conversation_id").eq("conversation_id", conversationId).eq("user_id", me).maybeSingle()
  if (!member.data || member.error) return { ok: false as const, error: "Розмова недоступна" }
  const result = await client.from("messages").select("*").eq("conversation_id", conversationId).in("id", ids).order("created_at").order("id")
  if (result.error) return { ok: false as const, error: "Не вдалося прочитати вибрані повідомлення" }
  return { ok: true as const, client, me, rows: result.data ?? [] }
}

export async function saveSelectedMessages(conversationId: string, ids: string[], expectedOwner: string): Promise<ToolResult<ChatBatchResult>> {
  const source = await batchSource(conversationId, ids, expectedOwner)
  if (!source.ok) return source
  if (!source.client) return { ok: true, data: { completed: ids, failed: [], targetId: "saved" } }
  const result: ChatBatchResult = { completed: [], failed: [] }
  for (const id of ids) {
    if (!source.rows.some(row => row.id === id)) { result.failed.push({ id, error: "Повідомлення більше недоступне" }); continue }
    try { const saved = await saveMessageToSelf(id); if (saved.ok) { result.completed.push(id); result.targetId = saved.data } else result.failed.push({ id, error: saved.error }) }
    catch { result.failed.push({ id, error: "Перевірте з’єднання та повторіть" }) }
  }
  return { ok: true, data: result }
}

export async function deleteSelectedMessages(conversationId: string, ids: string[], expectedOwner: string): Promise<ToolResult<ChatBatchResult>> {
  const source = await batchSource(conversationId, ids, expectedOwner)
  if (!source.ok) return source
  if (!source.client) return { ok: true, data: { completed: ids, failed: [] } }
  const permissions = await source.client.from("conversations").select("is_group,created_by").eq("id", conversationId).maybeSingle()
  if (permissions.error || !permissions.data) return { ok: false, error: "Не вдалося перевірити права видалення" }
  const result: ChatBatchResult = { completed: [], failed: [] }
  for (const id of ids) {
    const row: MessageRow | undefined = source.rows.find(row => row.id === id)
    if (!row) { result.failed.push({ id, error: "Повідомлення більше недоступне" }); continue }
    if (row.sender_id !== source.me && !(permissions.data.is_group && permissions.data.created_by === source.me)) { result.failed.push({ id, error: "В особистій розмові можна видалити лише свої повідомлення" }); continue }
    try { const removed = await deleteMessage(id); if (removed.ok) result.completed.push(id); else result.failed.push({ id, error: removed.error }) }
    catch { result.failed.push({ id, error: "Перевірте з’єднання та повторіть" }) }
  }
  return { ok: true, data: result }
}

export async function forwardSelectedMessages(conversationId: string, ids: string[], targetId: string, requests: Record<string, string>, expectedOwner: string): Promise<ToolResult<ChatBatchResult>> {
  if (!Array.isArray(ids) || !requests || typeof requests !== "object" || ids.some(id => !chatUuid.test(requests[id]))) return { ok: false, error: "Некоректний запит пересилання" }
  const source = await batchSource(conversationId, ids, expectedOwner)
  if (!source.ok) return source
  const client = source.client
  if (!client) return { ok: true, data: { completed: ids, failed: [], targetId } }
  if (!chatUuid.test(targetId)) return { ok: false, error: "Виберіть розмову" }
  const member = await client.from("conversation_members").select("conversation_id").eq("conversation_id", targetId).eq("user_id", source.me).maybeSingle()
  if (!member.data || member.error) return { ok: false, error: "Немає доступу до вибраної розмови" }
  const nonce = (id: string) => { const hash = createHash("sha256").update(`forward:${source.me}:${targetId}:${requests[id]}:${id}`).digest("hex"); return `${hash.slice(0,8)}-${hash.slice(8,12)}-5${hash.slice(13,16)}-a${hash.slice(17,20)}-${hash.slice(20,32)}` }
  const existing = await client.from("messages").select("id").eq("conversation_id", targetId).eq("sender_id", source.me).in("id", ids.map(nonce))
  if (existing.error) return { ok: false, error: "Не вдалося перевірити попереднє пересилання" }
  const confirmed = new Set((existing.data ?? []).map(row => row.id)), result: ChatBatchResult = { completed: [], failed: [], targetId }
  const ordered = [...source.rows.map(row => row.id), ...ids.filter(id => !source.rows.some(row => row.id === id))]
  for (const id of ordered) {
    const request = nonce(id)
    if (confirmed.has(request)) { result.completed.push(id); continue }
    const row = source.rows.find(message => message.id === id)
    if (!row) { result.failed.push({ id, error: "Оригінал більше недоступний" }); continue }
    try {
      const copied = await copyChatMessage(client, mapChatMessage(row as unknown as Record<string, unknown>), { conversationId, senderId: row.sender_id }, { conversationId: targetId, ownerId: source.me }, request, "forward")
      if (!copied.ok) { result.failed.push({ id, error: copied.error }); continue }
      const sent = await sendMessage(targetId, copied.data.content, copied.data.attachments, null, null, request, source.me, id)
      if (sent.ok) result.completed.push(id); else result.failed.push({ id, error: sent.error })
    } catch { result.failed.push({ id, error: "Перевірте з’єднання та повторіть" }) }
  }
  return { ok: true, data: result }
}

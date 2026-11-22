"use server"

import { createHash } from "node:crypto"
import { getSupabaseServerClient } from "@/lib/supabase/server"
import { conversations as mockConversations } from "@/lib/mock-data"
import { chatUuid, escapedChatSearch, mapChatMessage, validChatSearch, type ChatSearch, type ToolResult } from "@/lib/chat-message-tools"
import type { Message, ChatAttachment } from "@/types"
import { splitMessageText } from "@/lib/message-text"
import { SUPABASE_URL } from "@/lib/env"
import { validPostMediaPath } from "@/lib/media-path"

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
  const sourceSender = source.data.sender_id
  const legacy = splitMessageText(message.content).images.flatMap(value => {
    try {
      const url = new URL(value), project = new URL(SUPABASE_URL), prefix = "/storage/v1/object/public/post-media/"
      const parts = decodeURIComponent(url.pathname.slice(prefix.length)).split("/")
      return url.origin === project.origin && url.pathname.startsWith(prefix) && validPostMediaPath(parts) && parts[0] === sourceSender ? [{ value, path: parts.join("/"), name: parts[1] }] : []
    } catch { return [] }
  })
  if ((message.attachments?.length ?? 0) + legacy.length > 10) return { ok: false, error: "Можна зберегти не більше 10 вкладень одним повідомленням" }
  const duplicate = (error: { message: string; name: string; statusCode?: string }) => String(error.statusCode) === "409" || /^(?:The )?resource already exists$/i.test(error.message)
  const attachments: ChatAttachment[] = []
  for (const [index, attachment] of (message.attachments ?? []).entries()) {
    if (attachment.kind === "story") { attachments.push(attachment); continue }
    if (!attachment.path?.startsWith(`${source.data.conversation_id}/${source.data.sender_id}/`) || attachment.path.includes("..")) return { ok: false, error: "Вкладення більше недоступне" }
    const path = `${target.data}/${me}/saved-${messageId}-${index}-${attachment.path.split("/").at(-1)}`
    const copied = await client.storage.from("chat-files").copy(attachment.path, path)
    if (copied.error && !duplicate(copied.error)) return { ok: false, error: "Не вдалося зберегти вкладення. Спробуйте ще раз" }
    attachments.push({ ...attachment, path })
  }
  let content = message.content
  for (const [index, file] of legacy.entries()) {
    const path = `${target.data}/${me}/saved-legacy-${messageId}-${index}-${file.name}`
    const copied = await client.storage.from("post-media").copy(file.path, path, { destinationBucket: "chat-files" })
    if (copied.error && !duplicate(copied.error)) return { ok: false, error: "Не вдалося зберегти фото. Перевірте доступ до оригіналу" }
    const extension = file.name.split(".").at(-1)?.toLowerCase()
    attachments.push({ kind: "image", path, name: file.name, size: 0, mime: extension === "jpg" || extension === "jpeg" ? "image/jpeg" : `image/${extension}` })
    content = content.replace(file.value, "").trim()
  }
  const inserted = await client.from("messages").insert({ id, conversation_id: target.data, sender_id: me, content, attachments } as never)
  return inserted.error && inserted.error.code !== "23505" ? { ok: false, error: "Не вдалося зберегти повідомлення" } : { ok: true, data: target.data }
}

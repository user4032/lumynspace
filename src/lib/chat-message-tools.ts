import type { ChatAttachment, Message } from "@/types"
import { articlePlainText } from "./article-markdown"

export type ChatSearch = { query: string; kind: "all" | "image" | "audio" | "file"; from?: string; until?: string; cursor?: { id: string; at: string } }
export type ToolResult<T> = { ok: true; data: T } | { ok: false; error: string }
export const chatUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export const chatIsoDate = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/

export function mapChatMessage(row: Record<string, unknown>): Message {
  return { id: String(row.id), senderId: String(row.sender_id), content: String(row.content ?? ""), createdAt: String(row.created_at), replyTo: typeof row.reply_to === "string" ? row.reply_to : null, editedAt: typeof row.edited_at === "string" ? row.edited_at : null, attachments: Array.isArray(row.attachments) ? row.attachments as ChatAttachment[] : [], systemEvent: row.system_event as Message["systemEvent"], forwardedFrom: row.forwarded_from as Message["forwardedFrom"] }
}

export function validChatSearch(value: ChatSearch) {
  return typeof value?.query === "string" && value.query.length <= 200 && ["all", "image", "audio", "file"].includes(value.kind)
    && [value.from, value.until].every(date => !date || chatIsoDate.test(date) && Number.isFinite(Date.parse(date)))
    && (!value.cursor || chatUuid.test(value.cursor.id) && chatIsoDate.test(value.cursor.at) && Number.isFinite(Date.parse(value.cursor.at)))
    && (!value.from || !value.until || Date.parse(value.from) < Date.parse(value.until))
}

export function chatSearchDateRange(from: string, until: string): Pick<ChatSearch, "from" | "until"> {
  if ([from, until].some(value=>value && !/^\d{4}-\d{2}-\d{2}$/.test(value))) throw new Error("Перевірте вибрані дати")
  const start = from ? new Date(`${from}T00:00:00`) : null
  const end = until ? new Date(`${until}T00:00:00`) : null
  if (end) end.setDate(end.getDate()+1)
  if ([start,end].some(value=>value && !Number.isFinite(value.getTime())) || start && end && start >= end) throw new Error("Перевірте діапазон дат")
  return { ...(start ? {from:start.toISOString()} : {}), ...(end ? {until:end.toISOString()} : {}) }
}

export function escapedChatSearch(value: string) { return value.replace(/[\\%_]/g, "\\$&") }

export function chatSearchPreview(content: string) {
  let marker = "\uE000"
  while (content.includes(marker)) marker += "\uE000"
  return articlePlainText(content.replace(/(?<=[\p{L}\p{N}])_(?=[\p{L}\p{N}])/gu, marker)).replaceAll(marker, "_")
}

import type { Message } from "@/types"
import { chatIsoDate, chatUuid } from "./chat-message-tools"

export type ChatCursor = { id: string; at: string }
export type ChatHistoryPage = { messages: Message[]; more: boolean }
export function validChatCursor(cursor: ChatCursor) { return Boolean(cursor && chatUuid.test(cursor.id) && chatIsoDate.test(cursor.at) && Number.isFinite(Date.parse(cursor.at))) }
export function mergeChatMessages(current: Message[], incoming: Message[]) {
  const merged = new Map(current.map(message => [message.id, message]))
  for (const message of incoming) merged.set(message.id, { ...merged.get(message.id), ...message })
  return [...merged.values()].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt) || a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id))
}

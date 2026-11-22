"use server"

import { getSupabaseServerClient } from "@/lib/supabase/server"
import { conversations } from "@/lib/mock-data"
import { chatUuid, mapChatMessage, type ToolResult } from "@/lib/chat-message-tools"
import { validChatCursor, type ChatCursor } from "@/lib/chat-history"
import { libraryItems, type LibraryKind } from "@/lib/chat-library"
import type { Message } from "@/types"

export async function searchChatLibrary(conversationId: string, kind: LibraryKind, query: string, cursor: ChatCursor | null, expectedOwner: string): Promise<ToolResult<{ messages: Message[]; cursor: ChatCursor | null; more: boolean }>> {
  if (!["photos","videos","files","links"].includes(kind) || typeof query !== "string" || query.length > 120 || cursor && !validChatCursor(cursor)) return { ok: false, error: "Перевірте параметри пошуку" }
  const client = await getSupabaseServerClient()
  if (!client) return { ok: true, data: { messages: (conversations.find(c => c.id === conversationId)?.messages ?? []).filter(m => libraryItems([m],kind,query).length), cursor: null, more: false } }
  if (!chatUuid.test(conversationId)) return { ok: true, data: { messages: [], cursor: null, more: false } }
  const claims = await client.auth.getClaims()
  if (claims.data?.claims?.sub !== expectedOwner) return { ok: false, error: "Акаунт змінився. Відкрийте розмову знову" }
  const result = await client.rpc("search_chat_library", { p_conversation: conversationId, p_kind: kind, p_query: query.trim(), p_before_at: cursor?.at ?? null, p_before_id: cursor?.id ?? null })
  if (result.error) return { ok: false, error: "Не вдалося завантажити медіатеку" }
  const rows = (result.data ?? []).slice(0,40), last = rows.at(-1)
  return { ok: true, data: { messages: rows.map(row => mapChatMessage(row as unknown as Record<string,unknown>)), cursor: last ? { id: last.id, at: last.created_at } : null, more: (result.data?.length ?? 0) > 40 } }
}

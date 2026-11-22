"use server"

import { getSupabaseServerClient } from "@/lib/supabase/server"
import { chatIsoDate, chatUuid, type ToolResult } from "@/lib/chat-message-tools"
import { mapConversationPreference, type ConversationPreference, type ConversationPreferenceAction } from "@/lib/chat-organization"
export async function setConversationPreference(conversationId: string, action: ConversationPreferenceAction, expectedOwner: string, expectedUnread?: string | null): Promise<ToolResult<ConversationPreference>> {
  if (!["pin","unpin","archive","unarchive","unread","clear-unread"].includes(action) || expectedUnread && (!chatIsoDate.test(expectedUnread) || !Number.isFinite(Date.parse(expectedUnread)))) return { ok: false, error: "Некоректна дія" }
  const client = await getSupabaseServerClient()
  if (!client) return { ok: true, data: { pinnedAt: action === "pin" ? new Date().toISOString() : null, archived: action === "archive", markedUnreadAt: action === "unread" ? new Date().toISOString() : null } }
  if (!chatUuid.test(conversationId)) return { ok: false, error: "Спочатку почніть розмову" }
  const claims = await client.auth.getClaims()
  if (!claims.data?.claims?.sub || claims.data.claims.sub !== expectedOwner) return { ok: false, error: "Акаунт змінився. Увійдіть знову" }
  const result = await client.rpc("set_conversation_preference", { p_conversation: conversationId, p_action: action, p_expected_unread: expectedUnread ?? null })
  return result.error ? { ok: false, error: "Не вдалося зберегти. Перевірте з’єднання та повторіть" } : { ok: true, data: mapConversationPreference(result.data) }
}

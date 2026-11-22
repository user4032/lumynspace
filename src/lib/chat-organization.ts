export type ConversationPreference = { pinnedAt: string | null; archived: boolean; markedUnreadAt: string | null }
export type ConversationPreferenceAction = "pin" | "unpin" | "archive" | "unarchive" | "unread" | "clear-unread"
export const emptyConversationPreference = (): ConversationPreference => ({ pinnedAt: null, archived: false, markedUnreadAt: null })
export const CHAT_PREFERENCE_CHANGED = "lumyn:chat-preference-changed"
export function mapConversationPreference(value: unknown): ConversationPreference {
  const row = value as Partial<ConversationPreference> | null
  return { pinnedAt: typeof row?.pinnedAt === "string" ? row.pinnedAt : null, archived: row?.archived === true, markedUnreadAt: typeof row?.markedUnreadAt === "string" ? row.markedUnreadAt : null }
}

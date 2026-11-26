/** Messages already rendered by the open thread or the local outbox do not need a server refresh. */
export function shouldRefreshForMessageInsert(
  row: { conversation_id?: string; sender_id?: string } | undefined,
  activeId: string | undefined,
  meId: string,
): boolean {
  if (!row) return true
  if (activeId && row.conversation_id === activeId) return false
  if (row.sender_id === meId) return false
  return true
}

"use server"

import { getSupabaseServerClient } from "@/lib/supabase/server"
import { validPostDraft, type PostDraft } from "@/lib/post-request"
import { publicationError, validPublicationDraft, validSchedule, type PublicationDraft } from "@/lib/publication-drafts"
import type { ActionResult } from "./posts"
import type { Json } from "@/types/database"
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const signIn = "Увійдіть у Lumyn, щоб зберігати й планувати дописи на сервері"
async function session(owner: string) {
  const client = await getSupabaseServerClient()
  const claims = client ? await client.auth.getClaims() : null
  return { client, allowed: claims?.data?.claims?.sub === owner }
}
export async function savePublicationDraft(id: string, revision: number, value: PostDraft, publishAt: string | null, timezone: string, owner: string): Promise<ActionResult<PublicationDraft>> {
  if (!uuid.test(id) || !Number.isInteger(revision) || revision < 0 || !validPostDraft(value) || typeof timezone !== "string" || timezone.length > 100) return { ok: false, error: publicationError("invalid_draft") }
  if (publishAt !== null && !validSchedule(publishAt)) return { ok: false, error: publicationError("invalid_schedule") }
  const { client, allowed } = await session(owner)
  if (!client) return { ok: false, error: signIn }
  if (!allowed) return { ok: false, error: "Акаунт змінився. Збережіть чернетку після повторного входу" }
  const result = await client.rpc("save_publication_draft", { p_id: id, p_revision: revision, p_value: value as unknown as Json, p_publish_at: publishAt, p_timezone: timezone })
  if (result.error) return { ok: false, error: publicationError(result.error.message) }
  return validPublicationDraft(result.data) ? { ok: true, data: result.data } : { ok: false, error: "Не вдалося підтвердити збереження" }
}
export async function publishPublicationDraft(id: string, revision: number, value: PostDraft, owner: string): Promise<ActionResult<{ id: string }>> {
  if (!uuid.test(id) || !Number.isInteger(revision) || revision < 0 || !validPostDraft(value)) return { ok: false, error: publicationError("invalid_draft") }
  const { client, allowed } = await session(owner)
  if (!client) return { ok: false, error: signIn }
  if (!allowed) return { ok: false, error: "Акаунт змінився. Увійдіть знову" }
  const result = await client.rpc("publish_publication_draft", { p_id: id, p_revision: revision, p_value: value as unknown as Json })
  return result.error || !result.data ? { ok: false, error: publicationError(result.error?.message) } : { ok: true, data: { id: result.data } }
}
export async function changePublicationDraft(id: string, revision: number, action: "cancel" | "delete", owner: string): Promise<ActionResult> {
  if (!uuid.test(id) || !Number.isInteger(revision) || revision < 1 || !["cancel", "delete"].includes(action)) return { ok: false, error: "Некоректна дія" }
  const { client, allowed } = await session(owner)
  if (!client) return { ok: false, error: signIn }
  if (!allowed) return { ok: false, error: "Акаунт змінився. Увійдіть знову" }
  const result = await client.rpc("change_publication_draft", { p_id: id, p_revision: revision, p_action: action })
  return result.error ? { ok: false, error: publicationError(result.error.message) } : { ok: true }
}

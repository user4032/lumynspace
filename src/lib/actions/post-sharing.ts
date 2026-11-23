"use server"

import { getSupabaseServerClient } from "@/lib/supabase/server"
import { searchPeople, sendMessage, startDirectConversation } from "./social"
import { getSavedConversation } from "./chat-tools"
import { mapFeedRow } from "@/lib/feed-map"
import { articlePlainText } from "@/lib/article-markdown"
import { postPreviewMedia } from "@/lib/post-preview-media"
import { protectedPostMediaUrl } from "@/lib/media-path"
import { SUPABASE_URL } from "@/lib/env"
import type { FeedPostRow } from "@/types/database"
import type { ActionResult } from "./posts"

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export type SharePerson = { id: string; name: string; username: string; avatarUrl: string | null }
export type SharedPostPreview = { id: string; owner: string; author: SharePerson; text: string; image: string | null; media?: ReturnType<typeof postPreviewMedia> }
async function identity(owner: string) {
  const client = await getSupabaseServerClient()
  return client && (await client.auth.getClaims()).data?.claims?.sub === owner ? client : null
}
export async function postSharePeople(query: string, owner: string): Promise<ActionResult<SharePerson[]>> {
  const client = await identity(owner)
  if (!client) return { ok: false, error: "Увійдіть у Lumyn" }
  if (typeof query !== "string") return { ok: false, error: "Некоректний пошук" }
  if (query.trim()) return searchPeople(query.slice(0, 40))
  const [mine, follows] = await Promise.all([
    client.from("conversation_members").select("conversation_id").eq("user_id", owner).limit(60),
    client.from("follows").select("following_id").eq("follower_id", owner).limit(40),
  ])
  if (mine.error || follows.error) return { ok: false, error: "Не вдалося завантажити друзів" }
  const rooms = mine.data?.length ? await client.from("conversations").select("id").in("id", mine.data.map(row => row.conversation_id)).eq("is_group", false).is("saved_for", null).order("updated_at", { ascending: false }).limit(30) : { data: [], error: null }
  if (rooms.error) return { ok: false, error: "Не вдалося завантажити розмови" }
  const peers = rooms.data?.length ? await client.from("conversation_members").select("user_id,conversation_id").in("conversation_id", rooms.data.map(row => row.id)).neq("user_id", owner).limit(60) : { data: [], error: null }
  if (peers.error) return { ok: false, error: "Не вдалося завантажити розмови" }
  const ordered = [...new Set([...(rooms.data ?? []).flatMap(room => (peers.data ?? []).filter(member => member.conversation_id === room.id).map(member => member.user_id)), ...(follows.data ?? []).map(row => row.following_id)])]
  if (!ordered.length) return { ok: true, data: [] }
  const profiles = await client.from("profiles").select("id,username,display_name,avatar_url").in("id", ordered).not("onboarded_at", "is", null)
  if (profiles.error) return { ok: false, error: "Не вдалося завантажити друзів" }
  return { ok: true, data: ordered.flatMap(id => { const row = profiles.data?.find(profile => profile.id === id); return row ? [{ id, username: row.username, name: row.display_name || row.username, avatarUrl: row.avatar_url }] : [] }) }
}
export async function sharePostInChat(postId: string, recipient: string, comment: string, requestId: string, owner: string): Promise<ActionResult<{ conversationId: string }>> {
  if (!uuid.test(postId) || !uuid.test(requestId) || recipient !== "saved" && !uuid.test(recipient) || typeof comment !== "string" || comment.length > 1000) return { ok: false, error: "Перевірте допис і повідомлення" }
  const client = await identity(owner)
  if (!client) return { ok: false, error: "Акаунт змінився. Повідомлення не надіслане" }
  const source = await client.from("posts").select("id").eq("id", postId).maybeSingle()
  if (source.error || !source.data) return { ok: false, error: "Допис більше недоступний" }
  const room = recipient === "saved" ? await getSavedConversation() : await startDirectConversation(recipient, owner)
  if (!room.ok || !room.data) return { ok: false, error: room.ok ? "Не вдалося відкрити розмову" : room.error }
  const content = `${comment.trim() ? comment.trim() + "\n\n" : ""}https://lumyn.space/post/${postId}`
  const result = await sendMessage(room.data, content, [], null, null, requestId, owner)
  return result.ok && !result.mock ? { ok: true, data: { conversationId: room.data } } : { ok: false, error: result.ok ? "Увійдіть, щоб поділитися" : result.error }
}
export async function sharedPostPreview(postId: string, owner: string): Promise<SharedPostPreview | null> {
  if (!uuid.test(postId)) return null
  const client = await identity(owner)
  if (!client) return null
  const result = await client.from("feed_posts").select("*").eq("id", postId).maybeSingle()
  if (result.error || !result.data) return null
  const post = mapFeedRow(result.data as FeedPostRow)
  const preview = postPreviewMedia(post.media)
  const media = preview ? { ...preview, url: protectedPostMediaUrl(preview.url, SUPABASE_URL), poster: preview.poster ? protectedPostMediaUrl(preview.poster, SUPABASE_URL) : null } : null
  return { id: post.id, owner, author: { id: post.author.id, name: post.author.name, username: post.author.username, avatarUrl: post.author.avatarUrl ?? null }, text: articlePlainText(post.content).slice(0, 350), image: media?.poster ?? null, media }
}

import type { SupabaseClient } from "@supabase/supabase-js"
import type { Database } from "@/types/database"
import type { Post, PostMedia, PostReason } from "@/types"
import type { FeedPostRow } from "@/types/database"
import { hiResAvatarUrl } from "@/lib/avatar"
import { protectedPostMediaUrl } from "@/lib/media-path"
import { isPrivatePostMediaEnabled, SUPABASE_URL } from "@/lib/env"
import { BUILD_KINDS,type BuildKind } from "@/lib/builders"

/** Перетворює рядок view feed_posts у модель UI. */
export function mapFeedRow(row: FeedPostRow, reason: PostReason | null = null): Post {
  const media = (Array.isArray(row.media) ? row.media : []) as PostMedia[]
  const poll = media.find((m) => m.type === "poll")
  return {
    id: row.id,
    author: {
      id: row.author_id,
      username: row.author_username,
      name: row.author_display_name || row.author_username,
      avatarUrl: hiResAvatarUrl(row.author_avatar_url),
      accentColor: row.author_accent_color,
      verified: row.author_verified ?? false,
      frame: row.author_frame ?? null,
      frameExpiresAt: row.author_frame_expires_at ?? null,
      bio: "",
      status: "",
      joinedAt: row.created_at,
      followers: 0,
      following: 0,
      postsCount: 0,
    },
    community:
      row.community_slug && row.community_name
        ? { slug: row.community_slug, name: row.community_name }
        : null,
    content: row.content,
    media: media.filter((m) => m.type !== "poll").map((m) => m.type === "image" || m.type === "video" ? { ...m, url: protectedPostMediaUrl(m.url, SUPABASE_URL, isPrivatePostMediaEnabled) } : m),
    poll: poll && poll.type === "poll" ? { options: poll.options, votes: poll.options.map(() => 0) } : null,
    createdAt: row.created_at,
    lights: row.light_count,
    lit: row.viewer_has_lit,
    replies: row.reply_count,
    reposts: row.repost_count,
    views: row.view_count ?? 0,
    reposted: row.viewer_has_reposted,
    replyTo: row.reply_to,
    mode: row.mode,
    expiresAt: row.expires_at,
    audience: row.audience,
    reason,
    edited: Boolean(row.edited_at),
  }
}

/**
 * Дозаповнює рядки назвою/slug спільноти, якщо view feed_posts їх ще не має
 * (наприклад, до застосування міграції 0025). Після міграції — нуль запитів.
 */
export async function withCommunityMeta(supabase: SupabaseClient<Database>, rows: FeedPostRow[]): Promise<FeedPostRow[]> {
  const ids = [
    ...new Set(
      rows
        .filter((r) => r.community_id && (!r.community_slug || !r.community_name))
        .map((r) => r.community_id as string)
    ),
  ]
  if (!ids.length) return rows
  const { data } = await supabase.from("communities").select("id, slug, name").in("id", ids)
  const byId = new Map(((data ?? []) as { id: string; slug: string; name: string }[]).map((c) => [c.id, c]))
  return rows.map((row) => {
    if (!row.community_id || (row.community_slug && row.community_name)) return row
    const community = byId.get(row.community_id)
    return community ? { ...row, community_slug: community.slug, community_name: community.name } : row
  })
}

/**
 * Рядки стрічки → моделі UI з розв'язком репостів:
 *  • чистий репост (без тексту) → оригінальний допис + «X поширив»
 *  • цитування (репост + текст)  → допис із вбудованим quote
 *  • оригінал видалено/не видно  → репост-обгортку не показуємо
 */
export async function resolveFeedRows(supabase: SupabaseClient<Database>, inputRows: FeedPostRow[]): Promise<Post[]> {
  const enriched = await withCommunityMeta(supabase, inputRows)
  const rows = [...new Map(enriched.map((row) => [row.id, row])).values()]
  const contextIds = [...new Set(rows.flatMap((row) => [row.repost_of, row.reply_to]).filter((id): id is string => Boolean(id)))]
  const { data: contexts } = contextIds.length
    ? await supabase.from("feed_posts").select("*").in("id", contextIds)
    : { data: [] }
  const contextRows = await withCommunityMeta(supabase, (contexts ?? []) as FeedPostRow[])
  const rowById = new Map([...contextRows, ...rows].map((row) => [row.id, row]))
  const result: Post[] = []
  const resultById = new Map<string, Post>()
  const pureReposts = new Map<string, FeedPostRow[]>()

  for (const row of rows) {
    if (row.repost_of) {
      const original = rowById.get(row.repost_of)
      if (!original) continue
      if (!row.content.trim()) {
        const group = pureReposts.get(row.repost_of) ?? []
        group.push(row)
        pureReposts.set(row.repost_of, group)
      } else {
        const quote = mapFeedRow(row)
        quote.quote = mapFeedRow(original)
        result.push(quote)
        resultById.set(quote.id, quote)
      }
      continue
    }

    const post = mapFeedRow(row)
    if (row.reply_to) {
      const parent = rowById.get(row.reply_to)
      post.replyContext = parent ? mapFeedRow(parent) : null
    }
    result.push(post)
    resultById.set(post.id, post)
  }

  for (const [originalId, wrappers] of pureReposts) {
    const originalRow = rowById.get(originalId)
    if (!originalRow) continue
    const post = resultById.get(originalId) ?? mapFeedRow(originalRow)
    const reposters = wrappers.map((row) => mapFeedRow(row).author)
    post.reposters = [...new Map([...(post.reposters ?? []), ...reposters].map((person) => [person.id, person])).values()].slice(0, 3)
    post.feedRepostCount = post.reposts || wrappers.length
    post.feedActivityAt = [post.feedActivityAt, ...wrappers.map((row) => row.created_at), post.createdAt].filter(Boolean).sort().at(-1)
    if (!resultById.has(originalId)) {
      result.push(post)
      resultById.set(originalId, post)
    }
  }

  if (result.length) {
    const ids=result.map(post=>post.id)
    const [contexts,links]=await Promise.all([
      supabase.from("post_contexts").select("post_id,kind,question").in("post_id",ids),
      supabase.from("project_updates").select("post_id,project_id").in("post_id",ids),
    ])
    const projectIds=[...new Set((links.data ?? []).map(row=>row.project_id))]
    const projects=projectIds.length ? await supabase.from("projects").select("id,title").in("id",projectIds) : {data:[]}
    const projectById=new Map((projects.data ?? []).map(row=>[row.id,row]))
    for (const post of result) {
      const context=contexts.data?.find(row=>row.post_id===post.id)
      const link=links.data?.find(row=>row.post_id===post.id)
      if (context && Object.hasOwn(BUILD_KINDS,context.kind)) post.buildContext={ kind:context.kind as BuildKind,question:context.question }
      if (link && projectById.has(link.project_id)) post.project=projectById.get(link.project_id)
    }
  }
  return result
}

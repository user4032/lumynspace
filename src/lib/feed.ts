import type { FeedPage, FeedQuery, FeedTab, PostReason } from "@/types"
import type { FeedPostRow, ForYouRow } from "@/types/database"
import { getMockFeedPage, PAGE_SIZE } from "./mock-data"
import { getSupabaseBrowserClient } from "./supabase/client"
import { mapFeedRow, resolveFeedRows } from "./feed-map"
import { chronologicalPage } from "./feed-page"

export { mapFeedRow }

async function followedProjectRows(supabase:NonNullable<ReturnType<typeof getSupabaseBrowserClient>>,before?:string|null) {
  const { data:auth }=await supabase.auth.getUser()
  const me=auth.user?.id
  if (!me) return {rows:[] as FeedPostRow[],hasMore:false}
  const follows=await supabase.from("project_follows").select("project_id").eq("user_id",me).limit(1000)
  if (follows.error) throw follows.error
  if (!follows.data.length) return {rows:[] as FeedPostRow[],hasMore:false}
  const query=supabase.from("project_updates").select("post_id,created_at").in("project_id",follows.data.map(row=>row.project_id)).order("created_at",{ascending:false}).limit(PAGE_SIZE)
  if (before) query.lt("created_at",before)
  const updates=await query
  if (updates.error) throw updates.error
  const ids=updates.data.map(row=>row.post_id)
  if (!ids.length) return {rows:[] as FeedPostRow[],hasMore:false}
  const posts=await supabase.from("feed_posts").select("*").in("id",ids)
  if (posts.error) throw posts.error
  return {rows:posts.data as FeedPostRow[],hasMore:updates.data.length===PAGE_SIZE}
}

async function followedActivityRows(
  supabase: NonNullable<ReturnType<typeof getSupabaseBrowserClient>>,
  before?: string | null,
  includeReposts = false,
  includeSelf = true,
) {
  const { data: auth } = await supabase.auth.getUser()
  const userId = auth.user?.id
  if (!userId) return { rows: [] as FeedPostRow[], hasMore: false, nextBefore: before ?? null }
  const { data: follows } = await supabase
    .from("follows")
    .select("following_id")
    .eq("follower_id", userId)
    .eq("status", "accepted")
  const authorIds = [...new Set([...(includeSelf ? [userId] : []), ...(follows ?? []).map((row) => row.following_id)])]
  if (!authorIds.length) return { rows: [] as FeedPostRow[], hasMore: false, nextBefore: before ?? null }

  const repliesQuery = supabase.from("feed_posts").select("*").in("author_id", authorIds).not("reply_to", "is", null)
  const repostsQuery = includeReposts
    ? supabase.from("feed_posts").select("*").in("author_id", authorIds).not("repost_of", "is", null).is("reply_to", null)
    : null
  if (before) {
    repliesQuery.lt("created_at", before)
    repostsQuery?.lt("created_at", before)
  }
  const [repliesRes, repostsRes] = await Promise.all([
    repliesQuery.order("created_at", { ascending: false }).limit(13),
    repostsQuery?.order("created_at", { ascending: false }).limit(13) ?? Promise.resolve({ data: [] }),
  ])
  const reposts = (repostsRes.data ?? []) as FeedPostRow[]
  const replies = (repliesRes.data ?? []) as FeedPostRow[]
  const rows = [...reposts, ...replies]
  return {
    rows,
    hasMore: reposts.length === 13 || replies.length === 13,
    nextBefore: rows.length ? rows.map((row) => row.created_at).sort()[0] : before ?? null,
  }
}

/**
 * Одна сторінка стрічки.
 *  • «Для тебе» — RPC for_you_feed (ваги з profiles.feed_prefs, причина показу) + feed_posts.
 *  • «Підписки» — RPC following_feed (хронологічно).
 *  • Без Supabase — та сама формула на мок-даних (lib/mock-data.ts → scorePost).
 */
export async function fetchFeedPage(tab: FeedTab, q: FeedQuery): Promise<FeedPage> {
  const supabase = getSupabaseBrowserClient()
  if (!supabase) {
    await new Promise((r) => setTimeout(r, q.cursor === 0 ? 450 : 700))
    return getMockFeedPage(tab, q)
  }

  if (tab === "following") {
    const { data, error } = await supabase.rpc("following_feed", { p_limit: PAGE_SIZE, p_before: q.before ?? null })
    if (error) throw error
    const rows = (data ?? []) as FeedPostRow[]
    const [activity,projects] = await Promise.all([followedActivityRows(supabase, q.before),followedProjectRows(supabase,q.before)])
    const page=chronologicalPage([rows,activity.rows,projects.rows],PAGE_SIZE)
    const posts = (await resolveFeedRows(supabase, page.rows))
      .sort((a, b) => Date.parse(b.feedActivityAt ?? b.createdAt) - Date.parse(a.feedActivityAt ?? a.createdAt))
    const nextBefore = page.before ?? q.before ?? null
    return { posts, nextCursor: rows.length === PAGE_SIZE || activity.hasMore || projects.hasMore || page.overflow ? q.cursor + 1 : null, nextBefore }
  }

  // Ранжування на сервері; cursor рахує сторінки рекомендацій окремо від social activity.
  const offset = q.cursor * PAGE_SIZE
  const { data: ranked, error } = await supabase.rpc("for_you_feed", { p_limit: PAGE_SIZE, p_offset: offset })
  if (error) throw error
  const order = (ranked ?? []) as ForYouRow[]
  const { data: rows, error: e2 } = order.length
    ? await supabase.from("feed_posts").select("*").in("id", order.map((r) => r.post_id))
    : { data: [], error: null }
  if (e2) throw e2
  const byId = new Map(((rows ?? []) as FeedPostRow[]).map((r) => [r.id, r]))

  // імена для «чому я це бачу»
  const actorIds = [...new Set(order.map((r) => r.reason_actor_id).filter(Boolean))] as string[]
  const communityIds = [...new Set(order.map((r) => r.reason_community_id).filter(Boolean))] as string[]
  const [actors, comms] = await Promise.all([
    actorIds.length ? supabase.from("profiles").select("id, username, display_name").in("id", actorIds) : { data: [] },
    communityIds.length ? supabase.from("communities").select("id, slug, name").in("id", communityIds) : { data: [] },
  ])
  const actorById = new Map((actors.data ?? []).map((a) => [a.id, a]))
  const commById = new Map((comms.data ?? []).map((c) => [c.id, c]))

  const rankedRows = order.flatMap((r) => {
    const row = byId.get(r.post_id)
    if (!row) return []
    return [row]
  })
  const activity = await followedActivityRows(supabase, q.before, true, false)
  const posts = (await resolveFeedRows(supabase, [...rankedRows, ...activity.rows]))
    .map((base) => {
      const r = order.find((o) => o.post_id === base.id)
      if (!r?.reason) return base
      const actor = r.reason_actor_id ? actorById.get(r.reason_actor_id) : null
      const community = r.reason_community_id ? commById.get(r.reason_community_id) : null
      const reason: PostReason = {
        type: r.reason,
        actor: actor ? { id: actor.id, username: actor.username, name: actor.display_name || actor.username } : null,
        community: community ? { slug: community.slug, name: community.name } : null,
      }
      return { ...base, reason }
    })
    .filter((p) => !q.hiddenAuthors?.includes(p.author.id))

  return { posts, nextCursor: order.length === PAGE_SIZE || activity.hasMore ? q.cursor + 1 : null, nextBefore: activity.nextBefore }
}

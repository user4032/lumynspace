import "server-only"
import { cache } from "react"
import { articlePlainText } from "@/lib/article-markdown"
import { mapChatMessage } from "@/lib/chat-message-tools"

import type { ChatAttachment, Community, CommunityRole, Conversation, Notification, Post, Trend, User } from "@/types"
import type { CommunityMemberRow, CommunityRow, ConversationMemberRow, FeedPostRow, MessageRow, NotificationRow } from "@/types/database"
import { hashString } from "@/lib/format"
import { getSupabaseServerClient } from "@/lib/supabase/server"
import { mapFeedRow, resolveFeedRows, withCommunityMeta } from "@/lib/feed-map"
import { profilePostFeature, type ProfileFeatureItem } from "@/lib/profile-feature"
import { PUBLIC_PROFILE_COLUMNS, profileRowToUser, type PublicProfileRow } from "@/lib/profiles"

const WALL_LIMIT = 30
const FRIENDS_LIMIT = 50

export async function getProfileByUsername(username: string): Promise<User | null> {
  const supabase = await getSupabaseServerClient()
  if (!supabase) return null
  const handle = username.trim().toLowerCase()
  if (!/^[a-z0-9_]{1,24}$/.test(handle)) return null
  const { data } = await supabase.from("profiles").select(PUBLIC_PROFILE_COLUMNS).eq("username", handle).maybeSingle()
  return data ? profileRowToUser(data as PublicProfileRow) : null
}

export type ProfilePageData = {
  user: User
  isMe: boolean
  following: boolean
  requested: boolean
  posts: Post[]
  replies: Post[]
  reposts: Post[]
  friends: User[]
  top4: User[]
  featured?: ProfileFeatureItem
  featureProjects: ProfileFeatureItem[]
}

function readAttachments(m: object): ChatAttachment[] {
  const a = (m as { attachments?: unknown }).attachments
  return Array.isArray(a) ? (a as ChatAttachment[]) : []
}

export async function getProfilePage(username: string): Promise<ProfilePageData | null> {
  const supabase = await getSupabaseServerClient()
  if (!supabase) return null
  const user = await getProfileByUsername(username)
  if (!user) return null

  const { data: claims } = await supabase.auth.getClaims()
  const me = (claims?.claims?.sub as string | undefined) ?? null
  const isMe = me === user.id
  const top4Ids = (user.widgets?.top4 ?? []).slice(0, 4)
  const feature = user.widgets?.featured
  const features = Promise.all([
    feature?.kind === "post" ? supabase.from("posts").select("id,content").eq("id", feature.id).eq("author_id", user.id).eq("audience", "public").eq("mode", "permanent").is("reply_to", null).is("repost_of", null).maybeSingle() : null,
    feature?.kind === "project" ? supabase.from("projects").select("id,title").eq("id", feature.id).eq("owner_id", user.id).maybeSingle() : null,
    isMe ? supabase.from("projects").select("id,title").eq("owner_id", user.id).order("updated_at", { ascending: false }).limit(30) : null,
  ])
  const [followRes, postsRes, repliesRes, repostsRes, friendIdsRes, top4Res] = await Promise.all([
    me && !isMe
      ? supabase.from("follows").select("status").match({ follower_id: me, following_id: user.id }).maybeSingle()
      : Promise.resolve({ data: null }),
    supabase
      .from("feed_posts")
      .select("*")
      .eq("author_id", user.id)
      .is("reply_to", null)
      .is("repost_of", null)
      .order("created_at", { ascending: false })
      .limit(WALL_LIMIT),
    supabase
      .from("feed_posts")
      .select("*")
      .eq("author_id", user.id)
      .not("reply_to", "is", null)
      .is("repost_of", null)
      .order("created_at", { ascending: false })
      .limit(WALL_LIMIT),
    supabase
      .from("feed_posts")
      .select("*")
      .eq("author_id", user.id)
      .is("reply_to", null)
      .not("repost_of", "is", null)
      .order("created_at", { ascending: false })
      .limit(WALL_LIMIT),
    supabase
      .from("follows")
      .select("following_id")
      .eq("follower_id", user.id)
      .eq("status", "accepted")
      .order("created_at", { ascending: false })
      .limit(FRIENDS_LIMIT),
    top4Ids.length ? supabase.from("profiles").select(PUBLIC_PROFILE_COLUMNS).in("id", top4Ids) : Promise.resolve({ data: [] }),
  ])

  const friendIds = (friendIdsRes.data ?? []).map((r) => r.following_id)
  const [friendRes, iconRes, posts, replies, reposts, [featuredPost, featuredProject, projects]] = await Promise.all([
    friendIds.length
      ? supabase.from("profiles").select(PUBLIC_PROFILE_COLUMNS).in("id", friendIds)
      : Promise.resolve({ data: [] }),
    supabase.from("profiles").select("status_icon" as "id").eq("id", user.id).maybeSingle(),
    resolveFeedRows(supabase, (postsRes.data ?? []) as FeedPostRow[]),
    resolveFeedRows(supabase, (repliesRes.data ?? []) as FeedPostRow[]),
    resolveFeedRows(supabase, (repostsRes.data ?? []) as FeedPostRow[]),
    features,
  ])
  const featured: ProfileFeatureItem | undefined = featuredPost?.data
    ? profilePostFeature(featuredPost.data)
    : featuredProject?.data ? { kind: "project", ...featuredProject.data } : undefined
  const friendRows = friendRes.data
  const friendsById = new Map(((friendRows ?? []) as PublicProfileRow[]).map((r) => [r.id, profileRowToUser(r)]))
  const top4ById = new Map(((top4Res.data ?? []) as PublicProfileRow[]).map((r) => [r.id, profileRowToUser(r)]))

  const status = (followRes.data as { status?: string } | null)?.status
  if (!iconRes.error) user.statusIcon = (iconRes.data as { status_icon?: string | null } | null)?.status_icon ?? null
  return {
    user,
    isMe,
    following: status === "accepted",
    requested: status === "pending",
    posts,
    replies,
    reposts,
    friends: friendIds.map((id) => friendsById.get(id)).filter((u): u is User => Boolean(u)),
    featured,
    featureProjects: (projects?.data ?? []).map(project => ({ kind: "project", ...project })),
    top4: top4Ids.map((id) => top4ById.get(id)).filter((u): u is User => Boolean(u)),
  }
}

const postRowById = cache(async (id: string): Promise<FeedPostRow | null> => {
  const supabase = await getSupabaseServerClient()
  if (!supabase) return null
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null
  const { data, error } = await supabase.from("feed_posts").select("*").eq("id", id).maybeSingle()
  if (error) throw error
  return data as FeedPostRow | null
})

export async function getPostMetadata(id: string): Promise<{ content: string; authorName: string } | null> {
  const row = await postRowById(id)
  return row ? { content: row.content, authorName: row.author_display_name || row.author_username } : null
}

export async function getPostWithReplies(id: string): Promise<{ post: Post; replies: Post[] } | null> {
  const supabase = await getSupabaseServerClient()
  if (!supabase || !/^[0-9a-f-]{36}$/i.test(id)) return null

  const [postRow, repliesRes] = await Promise.all([
    postRowById(id),
    supabase.from("feed_posts").select("*").eq("reply_to", id).order("created_at", { ascending: true }).limit(100),
  ])
  if (!postRow) return null
  const [[post], replies] = await Promise.all([
    resolveFeedRows(supabase, [postRow]),
    resolveFeedRows(supabase, (repliesRes.data ?? []) as FeedPostRow[]),
  ])
  return {
    post,
    replies,
  }
}

export async function getBookmarkedPosts(): Promise<Post[]> {
  const supabase = await getSupabaseServerClient()
  if (!supabase) return []
  const { data: marks } = await supabase
    .from("bookmarks")
    .select("post_id, created_at, collection_id")
    .order("created_at", { ascending: false })
    .limit(100)
  const rows = (marks ?? []) as { post_id: string; created_at: string; collection_id: string | null }[]
  if (!rows.length) return []
  const { data: posts } = await supabase.from("feed_posts").select("*").in("id", rows.map((r) => r.post_id))
  const enriched = await withCommunityMeta(supabase, (posts ?? []) as FeedPostRow[])
  const byId = new Map(enriched.map((r) => [r.id, mapFeedRow(r)]))
  return rows.flatMap((r) => {
    const post = byId.get(r.post_id)
    return post ? [{ ...post, bookmarkCollectionId: r.collection_id }] : []
  })
}

export async function listVideoPosts(limit = 30, strict = false): Promise<Post[]> {
  const supabase = await getSupabaseServerClient()
  if (!supabase) return []
  const { data, error } = await supabase
    .from("feed_posts")
    .select("*")
    .not("media", "eq", "[]")
    .order("created_at", { ascending: false })
    .limit(150)
  if (error && strict) throw new Error("video_feed_unavailable")
  const rows = ((data ?? []) as FeedPostRow[]).filter((r) => {
    const media = Array.isArray(r.media) ? (r.media as { type?: string }[]) : []
    return media.some((m) => m?.type === "video")
  })
  return resolveFeedRows(supabase, rows.slice(0, limit))
}

export async function getPublicPostIds(limit = 200): Promise<{ id: string; created_at: string }[]> {
  const supabase = await getSupabaseServerClient()
  if (!supabase) return []
  const { data } = await supabase
    .from("posts")
    .select("id, created_at")
    .eq("audience", "public")
    .is("reply_to", null)
    .is("repost_of", null)
    .order("created_at", { ascending: false })
    .limit(limit)
  return (data ?? []) as { id: string; created_at: string }[]
}

export type AuthorStats = {
  views7d: number
  lights7d: number
  followers7d: number
  totalViews: number
  topPosts: { id: string; excerpt: string; views: number; lights: number; replies: number }[]
}

export async function getAuthorStats(): Promise<AuthorStats | null> {
  const supabase = await getSupabaseServerClient()
  if (!supabase) return null
  const { data } = await supabase.rpc("author_stats")
  const row = data as AuthorStats | null
  return row && typeof row.views7d === "number" ? row : null
}


type ServerClient = NonNullable<Awaited<ReturnType<typeof getSupabaseServerClient>>>

async function myId(supabase: ServerClient): Promise<string | null> {
  const { data } = await supabase.auth.getClaims()
  return (data?.claims?.sub as string | undefined) ?? null
}

function communityRowToCommunity(row: CommunityRow, role: CommunityRole | null = null): Community {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description,
    coverUrl: row.cover_url,
    avatarUrl: row.avatar_url,
    members: row.member_count ?? 0,
    postsPerDay: 0,
    isPrivate: row.is_private,
    membersVisible: row.members_visible !== false,
    role,
    tags: [],
    hue: hashString(row.slug) % 360,
  }
}

const COMMUNITY_COLUMNS = "id, slug, name, description, avatar_url, cover_url, is_private, owner_id, member_count, created_at, updated_at"

export async function listCommunities(limit = 50): Promise<{ mine: Community[]; recommended: Community[] }> {
  const supabase = await getSupabaseServerClient()
  if (!supabase) return { mine: [], recommended: [] }
  const me = await myId(supabase)
  const [commRes, memRes] = await Promise.all([
    supabase.from("communities").select(COMMUNITY_COLUMNS).order("member_count", { ascending: false }).limit(limit),
    me ? supabase.from("community_members").select("community_id, role").eq("user_id", me) : Promise.resolve({ data: [] }),
  ])
  const roles = new Map(((memRes.data ?? []) as Pick<CommunityMemberRow, "community_id" | "role">[]).map((m) => [m.community_id, m.role]))
  const all = ((commRes.data ?? []) as CommunityRow[]).map((r) => communityRowToCommunity(r, roles.get(r.id) ?? null))
  return { mine: all.filter((c) => c.role), recommended: all.filter((c) => !c.role) }
}

export async function getUserCommunities(userId: string): Promise<Community[]> {
  const supabase = await getSupabaseServerClient()
  if (!supabase) return []
  const { data: mem } = await supabase.from("community_members").select("community_id, role").eq("user_id", userId).limit(50)
  const rows = (mem ?? []) as Pick<CommunityMemberRow, "community_id" | "role">[]
  if (!rows.length) return []
  const { data } = await supabase.from("communities").select(COMMUNITY_COLUMNS).in("id", rows.map((r) => r.community_id))
  const roles = new Map(rows.map((r) => [r.community_id, r.role]))
  return ((data ?? []) as CommunityRow[]).map((r) => communityRowToCommunity(r, roles.get(r.id) ?? null))
}

export type CommunityPageData = {
  community: Community
  posts: Post[]
  members: { user: User; role: CommunityRole }[]
  requests: { user: User; createdAt: string }[]
  meId: string | null
}

export async function getCommunityPage(slug: string): Promise<CommunityPageData | null> {
  const supabase = await getSupabaseServerClient()
  if (!supabase) return null
  if (!/^[a-z0-9-]{3,40}$/.test(slug)) return null
  const { data: row } = await supabase.from("communities").select(COMMUNITY_COLUMNS).eq("slug", slug).maybeSingle()
  if (!row) return null
  const c = row as CommunityRow
  const me = await myId(supabase)
  const { data: privacyRow, error: privacyError } = await supabase
    .from("communities")
    .select("members_visible" as "is_private")
    .eq("id", c.id)
    .maybeSingle()
  if (!privacyError) {
    c.members_visible = (privacyRow as unknown as { members_visible?: boolean } | null)?.members_visible !== false
  }
  const [postsRes, memRes] = await Promise.all([
    supabase
      .from("feed_posts")
      .select("*")
      .eq("community_id", c.id)
      .is("reply_to", null)
      .order("created_at", { ascending: false })
      .limit(WALL_LIMIT),
    supabase.from("community_members").select("user_id, role").eq("community_id", c.id).order("joined_at", { ascending: true }).limit(100),
  ])
  const memRows = (memRes.data ?? []) as Pick<CommunityMemberRow, "user_id" | "role">[]
  const { data: profRows } = memRows.length
    ? await supabase.from("profiles").select(PUBLIC_PROFILE_COLUMNS).in("id", memRows.map((m) => m.user_id))
    : { data: [] }
  const byId = new Map(((profRows ?? []) as PublicProfileRow[]).map((r) => [r.id, profileRowToUser(r)]))
  const myRole = memRows.find((m) => m.user_id === me)?.role ?? null

  const { data: reqRows } = c.is_private && me
    ? await supabase.from("community_join_requests").select("user_id, created_at").eq("community_id", c.id).order("created_at", { ascending: true }).limit(100)
    : { data: [] }
  const reqs = (reqRows ?? []) as { user_id: string; created_at: string }[]
  const reqUserIds = reqs.map((r) => r.user_id).filter((id) => id !== me && !byId.has(id))
  const { data: reqProfiles } = reqUserIds.length
    ? await supabase.from("profiles").select(PUBLIC_PROFILE_COLUMNS).in("id", reqUserIds)
    : { data: [] }
  for (const r of (reqProfiles ?? []) as PublicProfileRow[]) byId.set(r.id, profileRowToUser(r))
  const canModerate = myRole === "owner" || myRole === "admin" || myRole === "mod"

  return {
    meId: me,
    requests: canModerate
      ? reqs.flatMap((r) => {
          const user = byId.get(r.user_id)
          return user ? [{ user, createdAt: r.created_at }] : []
        })
      : [],
    community: { ...communityRowToCommunity(c, myRole), requested: !myRole && reqs.some((r) => r.user_id === me) },
    posts: (await resolveFeedRows(supabase, (postsRes.data ?? []) as FeedPostRow[])).map((p) =>
      p.community ? p : { ...p, community: { slug: c.slug, name: c.name } }
    ),
    members: memRows.flatMap((m) => {
      const user = byId.get(m.user_id)
      return user ? [{ user, role: m.role }] : []
    }),
  }
}

export async function listSuggestedPeople(limit = 6): Promise<User[]> {
  const supabase = await getSupabaseServerClient()
  if (!supabase) return []
  const me = await myId(supabase)
  const { data: follows } = me
    ? await supabase.from("follows").select("following_id").eq("follower_id", me).limit(500)
    : { data: [] }
  const skip = new Set<string>([...(me ? [me] : []), ...((follows ?? []) as { following_id: string }[]).map((f) => f.following_id)])
  const { data } = await supabase
    .from("profiles")
    .select(PUBLIC_PROFILE_COLUMNS)
    .not("onboarded_at", "is", null)
    .order("followers_count", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(limit + skip.size)
  return ((data ?? []) as PublicProfileRow[])
    .filter((r) => !skip.has(r.id))
    .slice(0, limit)
    .map(profileRowToUser)
}

export type ViewerFollowStates = {
  viewerId: string
  byUserId: ReadonlyMap<string, "accepted" | "pending">
}

export async function listViewerFollowStates(userIds: string[]): Promise<ViewerFollowStates | null> {
  if (!userIds.length) return null
  const supabase = await getSupabaseServerClient()
  if (!supabase) return null
  const viewerId = await myId(supabase)
  if (!viewerId) return null

  const { data, error } = await supabase.from("follows")
    .select("following_id, status")
    .eq("follower_id", viewerId)
    .in("following_id", userIds)
  if (error) return null

  const byUserId = new Map<string, "accepted" | "pending">()
  for (const row of data ?? []) {
    if (row.status === "accepted" || row.status === "pending") byUserId.set(row.following_id, row.status)
  }
  return { viewerId, byUserId }
}

export async function listRecentPhotos(limit = 12): Promise<{ src: string; postId: string }[]> {
  const supabase = await getSupabaseServerClient()
  if (!supabase) return []
  const { data } = await supabase
    .from("feed_posts")
    .select("*")
    .contains("media", [{ type: "image" }])
    .order("created_at", { ascending: false })
    .limit(limit)
  return ((data ?? []) as FeedPostRow[])
    .flatMap((r) => mapFeedRow(r).media.flatMap((m) => (m.type === "image" && m.url ? [{ src: m.url, postId: r.id }] : [])))
    .slice(0, limit)
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const MESSAGES_LIMIT = 200

export async function listConversations(): Promise<{ meId: string | null; conversations: Conversation[] }> {
  const supabase = await getSupabaseServerClient()
  if (!supabase) return { meId: null, conversations: [] }
  const me = await myId(supabase)
  if (!me) return { meId: null, conversations: [] }
  const summaryRes = await supabase.rpc("conversation_list_summaries")
  if (summaryRes.error) throw summaryRes.error
  const myRows = [...(summaryRes.data ?? [])]
    .sort((a, b) => (b.last_created_at ?? "").localeCompare(a.last_created_at ?? ""))
    .slice(0, 100)
  if (!myRows.length) return { meId: me, conversations: [] }
  const ids = myRows.map((r) => r.conversation_id)
  const [convRes, membersRes, preferencesRes] = await Promise.all([
    supabase.from("conversations").select("id, is_group, title, created_by, saved_for, description, avatar_url").in("id", ids),
    supabase.from("conversation_members").select("conversation_id, user_id, last_read_at, joined_at").in("conversation_id", ids).neq("user_id", me),
    supabase.from("conversation_preferences").select("*").eq("user_id", me).in("conversation_id", ids),
  ])
  const convs = (convRes.data ?? []) as { id: string; is_group: boolean; title: string | null; created_by: string; saved_for: string | null; description: string; avatar_url: string | null }[]
  const convById = new Map(convs.map((c) => [c.id, c]))
  const others = (membersRes.data ?? []) as Pick<ConversationMemberRow, "conversation_id" | "user_id" | "last_read_at" | "joined_at">[]
  const { data: profRows } = others.length
    ? await supabase.from("profiles").select(PUBLIC_PROFILE_COLUMNS).in("id", [...new Set(others.map((o) => o.user_id))])
    : { data: [] }
  const users = new Map(((profRows ?? []) as PublicProfileRow[]).map((r) => [r.id, profileRowToUser(r)]))
  const summaryById = new Map(myRows.map((row) => [row.conversation_id, row]))
  const messagesById = new Map(myRows.map((row) => [
    row.conversation_id,
    row.last_message_id && row.last_sender_id && row.last_created_at
      ? [mapChatMessage({
          id: row.last_message_id,
          sender_id: row.last_sender_id,
          content: row.last_content ?? "",
          created_at: row.last_created_at,
          reply_to: row.last_reply_to,
          edited_at: row.last_edited_at,
          attachments: row.last_attachments,
        })]
      : [],
  ]))

  const conversations = myRows.flatMap((r): Conversation[] => {
    const conv = convById.get(r.conversation_id)
    if (!conv) return []
    const otherMembers = others.filter((o) => o.conversation_id === r.conversation_id)
    const memberUsers = otherMembers.map((o) => users.get(o.user_id)).filter((u): u is User => Boolean(u))
    const messages = messagesById.get(r.conversation_id) ?? []
    const unread = r.unread_count
    if (conv.saved_for === me) return [{ id: conv.id, user: { ...LIVE_PLACEHOLDER_USER, id: me, username: "", name: "Збережене" }, messages, unread: 0, saved: true, createdBy: me }]
    if (conv.is_group) {
      return [{ id: r.conversation_id, user: memberUsers[0] ?? LIVE_PLACEHOLDER_USER, messages, unread, lastReadAt: r.last_read_at, peerReadAt: r.peer_read_at, createdBy: conv.created_by, group: { title: conv.title ?? "Група", members: memberUsers, description: conv.description, avatarUrl: conv.avatar_url } }]
    }
    const user = memberUsers[0]
    if (!user) return []
    return [{ id: r.conversation_id, user, messages, unread, lastReadAt: r.last_read_at, peerReadAt: otherMembers.find(member => member.user_id === user.id)?.last_read_at ?? null }]
  })
  for (const conversation of conversations) {
    const preference = preferencesRes.data?.find(row => row.conversation_id === conversation.id)
    if (preference) conversation.preference = { pinnedAt: preference.pinned_at, archived: preference.archived, markedUnreadAt: preference.unread_marked_at }
  }
  const lastAt = (c: Conversation) => summaryById.get(c.id)?.last_created_at ?? ""
  conversations.sort((a, b) => lastAt(b).localeCompare(lastAt(a)))
  return { meId: me, conversations }
}

const LIVE_PLACEHOLDER_USER: User = {
  id: "",
  username: "lumyn",
  name: "Lumyn",
  bio: "",
  status: "",
  joinedAt: new Date(0).toISOString(),
  followers: 0,
  following: 0,
  postsCount: 0,
}

export async function getConversationThread(key: string, list: Conversation[]): Promise<Conversation | null> {
  let existing = list.find((c) => c.id === key || Boolean(c.user.username) && c.user.username === key.toLowerCase())
  const supabase = await getSupabaseServerClient()
  if (!supabase) return null
  if (!existing && UUID_RE.test(key)) {
    const me = await myId(supabase)
    if (me) {
      const saved = await supabase.from("conversations").select("id").eq("id", key).eq("saved_for", me).maybeSingle()
      if (saved.data) existing = { id: key, user: { ...LIVE_PLACEHOLDER_USER, id: me, username: "", name: "Збережене" }, messages: [], unread: 0, saved: true, createdBy: me }
    }
  }
  if (existing) {
    const me = await myId(supabase), readAt = existing.lastReadAt
    const [latest, first, count] = await Promise.all([
      supabase.from("messages").select("*").eq("conversation_id", existing.id).order("created_at", { ascending: false }).order("id", { ascending: false }).limit(MESSAGES_LIMIT + 1),
      me && readAt && !existing.saved ? supabase.from("messages").select("id,created_at").eq("conversation_id", existing.id).neq("sender_id", me).gt("created_at", readAt).order("created_at").order("id").limit(1).maybeSingle() : Promise.resolve({ data: null, error: null }),
      me && readAt && !existing.saved ? supabase.from("messages").select("id", { count: "exact", head: true }).eq("conversation_id", existing.id).neq("sender_id", me).gt("created_at", readAt) : Promise.resolve({ count: 0, error: null }),
    ])
    let rows = (latest.data ?? []).slice(0, MESSAGES_LIMIT).reverse(), hasMoreBefore = (latest.data?.length ?? 0) > MESSAGES_LIMIT, hasMoreAfter = false
    const firstUnread = first.data ? { id: first.data.id, createdAt: first.data.created_at } : null
    if (firstUnread && !rows.some(row => row.id === firstUnread.id)) {
      const pivot = firstUnread, result = await supabase.from("messages").select("*").eq("conversation_id", existing.id)
        .or(`created_at.gt.${pivot.createdAt},and(created_at.eq.${pivot.createdAt},id.gte.${pivot.id})`).order("created_at").order("id").limit(MESSAGES_LIMIT + 1)
      if (!result.error) { rows = (result.data ?? []).slice(0, MESSAGES_LIMIT); hasMoreBefore = true; hasMoreAfter = (result.data?.length ?? 0) > MESSAGES_LIMIT }
    }
    const messages = (rows as Pick<MessageRow, "id" | "sender_id" | "content" | "created_at" | "reply_to" | "edited_at">[])
      .map((m) => ({ ...mapChatMessage(m), attachments: readAttachments(m) }))
    return { ...existing, messages, hasMoreBefore, hasMoreAfter, firstUnread, unread: count.error ? existing.unread : count.count ?? 0 }
  }
  if (UUID_RE.test(key)) return null
  const user = await getProfileByUsername(key)
  if (!user) return null
  const me = await myId(supabase)
  if (!me || me === user.id) return null
  // Resolve the idempotent UUID on open so the composer, subscriptions and
  // sidebar all use the final conversation id before the first message is sent.
  const { data: started, error: startError } = await supabase.rpc("start_direct_conversation", { other_user: user.id })
  if (!startError && typeof started === "string" && UUID_RE.test(started)) {
    return { id: started, user, messages: [], unread: 0, peerReadAt: null }
  }
  return { id: user.username, user, messages: [], unread: 0 }
}

export async function listNotifications(limit = 100, notificationId?: string): Promise<Notification[]> {
  const supabase = await getSupabaseServerClient()
  if (!supabase) return []
  const me = await myId(supabase)
  if (!me) return []
  await supabase.rpc("sync_expired_frames")
  let query = supabase
    .from("notifications")
    .select("*")
    .eq("recipient_id", me)
    .order("created_at", { ascending: false })
    .limit(limit)
  if (notificationId) query = query.eq("id", notificationId)
  const { data } = await query
  const rows = (data ?? []) as Pick<NotificationRow, "id" | "actor_id" | "type" | "post_id" | "conversation_id" | "frame_key" | "agg_count" | "read_at" | "created_at">[]
  if (!rows.length) return []
  const actorIds = [...new Set(rows.map((r) => r.actor_id))]
  const postIds = [...new Set(rows.flatMap((r) => (r.post_id ? [r.post_id] : [])))]
  const [actorsRes, postsRes] = await Promise.all([
    supabase.from("profiles").select(PUBLIC_PROFILE_COLUMNS).in("id", actorIds),
    postIds.length ? supabase.from("posts").select("id, content").in("id", postIds) : Promise.resolve({ data: [] }),
  ])
  const actors = new Map(((actorsRes.data ?? []) as PublicProfileRow[]).map((r) => [r.id, profileRowToUser(r)]))
  const previews = new Map(((postsRes.data ?? []) as { id: string; content: string }[]).map((p) => [p.id, articlePlainText(p.content)]))
  return rows.flatMap((r): Notification[] => {
    const actor = actors.get(r.actor_id)
    if (!actor) return []
    const preview = r.post_id ? previews.get(r.post_id)?.slice(0, 120) : undefined
    return [{ id: r.id, type: r.type, actor, postId: r.post_id, conversationId: r.conversation_id, frameKey: r.frame_key, count: r.agg_count ?? 1, preview, createdAt: r.created_at, read: Boolean(r.read_at) }]
  })
}

export async function getMyStreak(): Promise<number> {
  const supabase = await getSupabaseServerClient()
  if (!supabase) return 0
  const { data } = await supabase.rpc("activity_streak")
  return typeof data === "number" ? data : 0
}

export async function listTrends(limit = 10): Promise<Trend[]> {
  const supabase = await getSupabaseServerClient()
  if (!supabase) return []
  const { data, error } = await supabase.rpc("trending_hashtags", { p_days: 7, p_limit: limit })
  if (error || !data) return []
  return (data as { tag: string; posts: number }[]).map((r) => ({ tag: r.tag, category: "За 7 днів", posts: Number(r.posts) }))
}

export type SearchResults = { people: User[]; communities: Community[]; posts: Post[] }

export async function searchAll(query: string, limits = { people: 6, communities: 6, posts: 20 }): Promise<SearchResults> {
  const empty = { people: [], communities: [], posts: [] }
  const supabase = await getSupabaseServerClient()
  if (!supabase) return empty
  const q = query.replace(/[%_,()*\\:"]/g, " ").replace(/\s+/g, " ").trim().slice(0, 60)
  if (!q) return empty
  const tag = q.replace(/^#/, "")
  const [peopleRes, commRes, postsRes] = await Promise.all([
    supabase
      .from("profiles")
      .select(PUBLIC_PROFILE_COLUMNS)
      .not("onboarded_at", "is", null)
      .or(`username.ilike.%${tag}%,display_name.ilike.%${tag}%`)
      .limit(limits.people),
    supabase
      .from("communities")
      .select(COMMUNITY_COLUMNS)
      .or(`name.ilike.%${tag}%,slug.ilike.%${tag}%,description.ilike.%${tag}%`)
      .order("member_count", { ascending: false })
      .limit(limits.communities),
    supabase
      .from("feed_posts")
      .select("*")
      .is("reply_to", null)
      .is("repost_of", null)
      .ilike("content", `%${q}%`)
      .order("created_at", { ascending: false })
      .limit(limits.posts),
  ])
  return {
    people: ((peopleRes.data ?? []) as PublicProfileRow[]).map(profileRowToUser),
    communities: ((commRes.data ?? []) as CommunityRow[]).map((r) => communityRowToCommunity(r)),
    posts: await resolveFeedRows(supabase, (postsRes.data ?? []) as FeedPostRow[]),
  }
}


import type { UpdateArticle } from "@/lib/updates"
import type { SupportTicket, SupportReply } from "@/lib/support-inbox"
import type { DeviceSession } from "@/lib/device-sessions"

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type CommunityRole = "owner" | "admin" | "mod" | "member"
export type NotificationType =
  | "like"
  | "light"
  | "reply"
  | "follow"
  | "follow_request"
  | "repost"
  | "mention"
  | "message"
  | "friend_joined"
  | "frame_expired"

export type PostMode = "permanent" | "glow"
export type PostAudience = "public" | "close_friends" | "circle"
export type DmPolicy = "everyone" | "followers" | "nobody"
export type FollowStatus = "pending" | "accepted"
export type FeedReason = "friend_light" | "community_popular" | "new_author" | "popular"
export type BannerStyle = "aurora" | "mesh" | "grid" | "image" | "solid"
export type ReportTarget = "post" | "profile" | "message" | "community"
export type ReportReason =
  | "spam"
  | "harassment"
  | "hate"
  | "violence"
  | "nudity"
  | "self_harm"
  | "impersonation"
  | "minor_safety"
  | "other"
export type ReportStatus = "open" | "reviewing" | "resolved" | "dismissed"

export type ImageMedia = {
  mime?: string
  type: "image"
  url: string
  width?: number
  height?: number
  alt?: string
}
export type CodeMedia = { type: "code"; lang: string; code: string; filename?: string }
export type PollMedia = { type: "poll"; options: string[]; ends_at?: string }
export type VideoMedia = {
  type: "video"
  url: string
  mime?: string
  width?: number
  height?: number
  poster?: string
}
export type AudioMedia = { type: "audio"; url: string; name?: string; mime?: string }
export type PostMedia = ImageMedia | VideoMedia | AudioMedia | CodeMedia | PollMedia

export type ProfileFeature = { kind: "post" | "project"; id: string }

export type ProfileWidgets = {
  featured?: ProfileFeature
  top4?: string[]
  now_playing?: { title: string; artist: string } | null
  profile_track?: import("@/lib/profile-track").ProfileTrack
}

export type FeedPrefs = {
  social: number
  media: number
}

type Timestamps = { created_at: string }

export type ProfileRow = Timestamps & {
  id: string
  username: string
  display_name: string
  avatar_url: string | null
  cover_url: string | null
  bio: string
  status: string
  status_expires_at: string | null
  location: string
  website: string
  followers_count: number
  following_count: number
  posts_count: number
  accent_color: string
  banner_style: BannerStyle
  widgets: Json
  feed_prefs: Json
  birth_year: number | null
  is_private: boolean
  dm_policy: DmPolicy
  hide_following?: boolean
  verified?: boolean
  is_admin?: boolean
  onboarded_at: string | null
  invited_by: string | null
  updated_at: string
  frame?: string | null
  frame_expires_at?: string | null
}

export type CommunityRow = Timestamps & {
  id: string
  slug: string
  name: string
  description: string
  avatar_url: string | null
  cover_url: string | null
  is_private: boolean
  members_visible?: boolean
  owner_id: string
  member_count: number
  updated_at: string
}

export type CommunityMemberRow = {
  community_id: string
  user_id: string
  role: CommunityRole
  joined_at: string
}

export type PostRow = Timestamps & {
  id: string
  author_id: string
  community_id: string | null
  content: string
  media: Json
  reply_to: string | null
  repost_of: string | null
  light_count: number
  reply_count: number
  repost_count: number
  mode: PostMode
  expires_at: string | null
  audience: PostAudience
  circle_id: string | null
  updated_at: string
  edited_at?: string | null
}

export type LightRow = Timestamps & { user_id: string; post_id: string }
export type BookmarkRow = Timestamps & { user_id: string; post_id: string; collection_id?: string | null }
export type BookmarkCollectionRow = Timestamps & {
  id: string
  user_id: string
  name: string
  updated_at: string
}
export type BookmarkCollectionItemRow = {
  collection_id: string
  post_id: string
  added_at: string
}
export type PushSubscriptionRow = Timestamps & {
  user_id: string
  endpoint: string
  p256dh: string
  auth: string
  user_agent: string | null
}
export type PollVoteRow = Timestamps & {
  post_id: string
  user_id: string
  option_index: number
}
export type FollowRow = Timestamps & { follower_id: string; following_id: string; status: FollowStatus }

export type ConversationRow = Timestamps & {
  description?: string
  avatar_url?: string | null
  id: string
  created_by: string
  is_group: boolean
  title: string | null
  updated_at: string
  saved_for?: string | null
}

export type ConversationMemberRow = {
  muted?: boolean
  conversation_id: string
  user_id: string
  joined_at: string
  last_read_at: string
}

export type MessageRow = Timestamps & {
  system_event?: Json | null
  forwarded_from?: Json | null
  id: string
  conversation_id: string
  sender_id: string
  content: string
  attachments: Json
  edited_at: string | null
  reply_to?: string | null
}

export type MessageReactionRow = Timestamps & {
  message_id: string
  user_id: string
  emoji: string
}

export type StoryRow = Timestamps & {
  id: string
  author_id: string
  media_url: string
  mime: string
  duration_sec: number
  caption: string | null
  audience: PostAudience
  circle_id: string | null
  expires_at: string
}

export type StoryViewRow = { story_id: string; viewer_id: string; viewed_at: string }

export type StoryLightRow = { story_id: string; user_id: string; created_at: string }

export type StoryReactionRow = { story_id: string; user_id: string; emoji: string; created_at: string }

export type NotificationRow = Timestamps & {
  agg_count?: number
  id: string
  recipient_id: string
  actor_id: string
  type: NotificationType
  post_id: string | null
  conversation_id: string | null
  frame_key: string | null
  read_at: string | null
}

export type UserFrameRow = {
  user_id: string
  frame: string
  expires_at: string | null
  code: string | null
  acquired_at: string
}

export type CommunityJoinRequestRow = { community_id: string; user_id: string; created_at: string }

export type CloseFriendRow = Timestamps & { owner_id: string; friend_id: string }
export type CircleRow = Timestamps & { id: string; owner_id: string; name: string; emoji: string }
export type CircleMemberRow = { circle_id: string; user_id: string; added_at: string }
export type InviteRow = Timestamps & {
  code: string
  inviter_id: string
  used_by: string | null
  used_at: string | null
}
export type ReservedHandleRow = Timestamps & { handle: string; email: string; claimed_by: string | null }
export type BlockRow = Timestamps & { blocker_id: string; blocked_id: string }
export type MuteRow = Timestamps & { muter_id: string; muted_id: string }
export type ReportRow = Timestamps & {
  id: string
  reporter_id: string
  target_type: ReportTarget
  target_id: string
  reason: ReportReason
  details: string
  status: ReportStatus
  resolved_at: string | null
}

export type FeedPostRow = PostRow & {
  author_username: string
  author_display_name: string
  author_avatar_url: string | null
  author_accent_color: string
  viewer_has_lit: boolean
  viewer_has_reposted: boolean
  author_verified?: boolean
  view_count?: number
  author_frame?: string | null
  author_frame_expires_at?: string | null
  community_slug?: string | null
  community_name?: string | null
}

export type ForYouRow = {
  post_id: string
  score: number
  reason: FeedReason | null
  reason_actor_id: string | null
  reason_community_id: string | null
}

type Insertable<Row, Required extends keyof Row> = Pick<Row, Required> &
  Partial<Omit<Row, Required>>

type Table<Row, Required extends keyof Row> = {
  Row: Row
  Insert: Insertable<Row, Required>
  Update: Partial<Row>
  Relationships: []
}

export type Database = {
  public: {
    Tables: {
      support_tickets: Table<SupportTicket, "id" | "fingerprint" | "email" | "subject" | "message">
      support_replies: Table<SupportReply, "id" | "ticket_id" | "message" | "mail_payload">
      user_preferences: Table<{ user_id: string; settings: Json }, "user_id">
      post_thread_mutes: Table<{ user_id: string; post_id: string }, "user_id" | "post_id">
      projects: Table<{ id: string; owner_id: string; title: string; description: string; demo_url: string; repository_url: string; created_at: string; updated_at: string }, "title">
      project_collaborators: Table<{ project_id: string; user_id: string; accepted: boolean }, "project_id" | "user_id">
      project_follows: Table<{ project_id: string; user_id: string }, "project_id">
      project_updates: Table<{ project_id: string; post_id: string; created_at: string }, "project_id" | "post_id">
      post_contexts: Table<{ post_id: string; kind: string; question: string }, "post_id" | "kind">
      updates: Table<UpdateArticle, "title">
      profiles: Table<ProfileRow, "id" | "username">
      communities: Table<CommunityRow, "slug" | "name" | "owner_id">
      community_members: Table<CommunityMemberRow, "community_id" | "user_id">
      posts: Table<PostRow, "author_id">
      lights: Table<LightRow, "user_id" | "post_id">
      bookmarks: Table<BookmarkRow, "user_id" | "post_id">
      bookmark_collections: Table<BookmarkCollectionRow, "user_id" | "name">
      bookmark_collection_items: Table<BookmarkCollectionItemRow, "collection_id" | "post_id">
      push_subscriptions: Table<PushSubscriptionRow, "user_id" | "endpoint" | "p256dh" | "auth">
      message_reactions: Table<MessageReactionRow, "message_id" | "user_id" | "emoji">
      frame_codes: { Row: { code: string; frame: string; duration_days: number; used_by: string | null; used_at: string | null; revoked: boolean; created_at: string }; Insert: { code: string; frame: string; created_by: string }; Update: Record<string, never>; Relationships: [] }
      user_frames: Table<UserFrameRow, "user_id" | "frame">
      stories: Table<StoryRow, "author_id" | "media_url" | "mime">
      story_views: Table<StoryViewRow, "story_id" | "viewer_id">
      story_lights: Table<StoryLightRow, "story_id" | "user_id">
      story_reactions: Table<StoryReactionRow, "story_id" | "user_id" | "emoji">
      poll_votes: Table<PollVoteRow, "post_id" | "user_id" | "option_index">
      follows: Table<FollowRow, "follower_id" | "following_id">
      conversations: Table<ConversationRow, never>
      message_pins: Table<{ conversation_id: string; message_id: string; pinned_by: string; created_at: string }, "conversation_id" | "message_id" | "pinned_by">
      conversation_members: Table<ConversationMemberRow, "conversation_id" | "user_id">
      conversation_preferences: Table<{ user_id: string; conversation_id: string; pinned_at: string | null; archived: boolean; unread_marked_at: string | null }, "user_id" | "conversation_id">
      publication_drafts: Table<{ id: string; author_id: string; value: Json; status: string; publish_at: string | null; timezone: string; revision: number; approved_aal: string; post_id: string | null; error_code: string | null; updated_at: string; created_at: string }, "id" | "author_id" | "value">
      messages: Table<MessageRow, "conversation_id" | "sender_id" | "content">
      notifications: Table<NotificationRow, "recipient_id" | "actor_id" | "type">
      close_friends: Table<CloseFriendRow, "owner_id" | "friend_id">
      circles: Table<CircleRow, "name">
      circle_members: Table<CircleMemberRow, "circle_id" | "user_id">
      invites: Table<InviteRow, "code">
      reserved_handles: Table<ReservedHandleRow, "handle" | "email">
      blocks: Table<BlockRow, "blocker_id" | "blocked_id">
      mutes: Table<MuteRow, "muter_id" | "muted_id">
      reports: Table<ReportRow, "target_type" | "target_id" | "reason">
      community_join_requests: Table<CommunityJoinRequestRow, "community_id">
    }
    Views: {
      feed_posts: { Row: FeedPostRow; Relationships: [] }
    }
    Functions: {
      save_publication_draft: { Args: { p_id: string; p_revision: number; p_value: Json; p_publish_at?: string | null; p_timezone?: string }; Returns: Json }
      publish_publication_draft: { Args: { p_id: string; p_revision: number; p_value: Json }; Returns: string }
      change_publication_draft: { Args: { p_id: string; p_revision: number; p_action: string }; Returns: undefined }
      publish_due_publications: { Args: { p_limit?: number }; Returns: Json }
      acknowledge_chat_read: { Args: { p_conversation: string; p_message?: string | null }; Returns: undefined }
      conversation_list_summaries: {
        Args: Record<string, never>
        Returns: {
          conversation_id: string
          last_read_at: string
          last_message_id: string | null
          last_sender_id: string | null
          last_content: string | null
          last_created_at: string | null
          last_reply_to: string | null
          last_edited_at: string | null
          last_attachments: Json | null
          unread_count: number
          peer_read_at: string | null
        }[]
      }
      set_conversation_preference: { Args: { p_conversation: string; p_action: string; p_expected_unread?: string | null }; Returns: Json }
      search_chat_library: { Args: { p_conversation: string; p_kind: string; p_query?: string; p_before_at?: string | null; p_before_id?: string | null }; Returns: MessageRow[] }
      device_link_service: {Args:{p_action:string;p_id:string;p_secret_hash?:string;p_device?:string;p_ip_hash?:string;p_code?:string;p_lease?:string;p_token?:string};Returns:Json}
      my_device_link: {Args:{p_action:string;p_id:string};Returns:Json}
      my_session_status: { Args: Record<string, never>; Returns: boolean }
      touch_my_session: { Args: { p_user_agent?: string }; Returns: undefined }
      my_device_sessions: { Args: Record<string, never>; Returns: DeviceSession[] }
      revoke_my_session: { Args: { p_session: string }; Returns: boolean }
      revoke_other_sessions: { Args: Record<string, never>; Returns: number }
      patch_calm_preferences: { Args: { p_patch: Json }; Returns: Json }
      is_thread_muted: { Args: { p_user: string; p_post: string }; Returns: boolean }
      can_edit_project: { Args: { p_project: string }; Returns: boolean }
      publish_project_update: { Args: { p_project: string; p_content: string; p_request: string; p_kind?: string; p_question?: string }; Returns: string }
      can_access_post_media: { Args: { p_name: string }; Returns: boolean }
      request_account_deletion: { Args: { p_username: string }; Returns: string }
      account_deletion_status: { Args: Record<string, never>; Returns: { status: string; created_at: string; completed_at: string | null }[] }
      is_admin: { Args: Record<string, never>; Returns: boolean }
      start_direct_conversation: { Args: { other_user: string }; Returns: string }
      get_saved_conversation: { Args: Record<string, never>; Returns: string }
      set_message_pin: { Args: { p_message: string; p_on: boolean }; Returns: undefined }
      delete_message: { Args: { p_message: string }; Returns: boolean }
      is_community_member: { Args: { cid: string }; Returns: boolean }
      is_conversation_member: { Args: { conv: string }; Returns: boolean }
      can_view_community: { Args: { cid: string }; Returns: boolean }
      can_view_post: { Args: { pid: string }; Returns: boolean }
      can_dm: { Args: { sender: string; recipient: string }; Returns: boolean }
      is_blocked_between: { Args: { a: string; b: string }; Returns: boolean }
      community_role_of: {
        Args: { cid: string; uid?: string }
        Returns: CommunityRole | null
      }
      create_invite: { Args: Record<string, never>; Returns: string }
      invite_required: { Args: Record<string, never>; Returns: boolean }
      is_handle_available: { Args: { p_handle: string }; Returns: boolean }
      reserve_handle: { Args: { p_handle: string; p_email: string }; Returns: boolean }
      complete_onboarding: {
        Args: { p_username: string; p_birth_year: number; p_invite_code?: string | null; p_accent?: string | null }
        Returns: undefined
      }
      respond_follow_request: { Args: { p_follower: string; p_accept: boolean }; Returns: undefined }
      for_you_feed: { Args: { p_limit?: number; p_offset?: number }; Returns: ForYouRow[] }
      following_feed: { Args: { p_limit?: number; p_before?: string | null }; Returns: FeedPostRow[] }
      trending_hashtags: { Args: { p_days?: number; p_limit?: number }; Returns: { tag: string; posts: number }[] }
      mark_conversation_read: { Args: { p_conversation: string }; Returns: undefined }
      respond_join_request: { Args: { p_community: string; p_user: string; p_accept: boolean }; Returns: undefined }
      delete_my_account: { Args: Record<string, never>; Returns: undefined }
      record_post_view: { Args: { p_post: string }; Returns: number }
      post_view_count: { Args: { p_post: string }; Returns: number }
      push_endpoints_for: { Args: { p_user: string }; Returns: Json }
      push_remove_endpoint: { Args: { p_endpoint: string }; Returns: undefined }
      author_stats: { Args: Record<string, never>; Returns: Json }
      can_view_story: { Args: { sid: string }; Returns: boolean }
      create_frame_codes: { Args: { p_frame: string; p_count: number; p_days: number }; Returns: string[] }
      list_frame_codes: {
        Args: Record<string, never>
        Returns: { code: string; frame: string; duration_days: number; used_by: string | null; used_username: string | null; used_at: string | null; revoked: boolean; created_at: string }[]
      }
      activity_streak: { Args: Record<string, never>; Returns: number }
      activate_frame_code: { Args: { p_code: string }; Returns: { frame: string; expires_at: string | null } }
      revoke_frame_code: { Args: { p_code: string }; Returns: undefined }
      clear_my_frame: { Args: Record<string, never>; Returns: undefined }
      select_my_frame: { Args: { p_frame: string }; Returns: { frame: string; expires_at: string | null } }
      sync_expired_frames: { Args: Record<string, never>; Returns: number }
    }
    Enums: {
      community_role: CommunityRole
      notification_type: NotificationType
      post_mode: PostMode
      post_audience: PostAudience
      dm_policy: DmPolicy
      follow_status: FollowStatus
      feed_reason: FeedReason
      report_target: ReportTarget
      report_reason: ReportReason
      report_status: ReportStatus
    }
    CompositeTypes: Record<string, never>
  }
}

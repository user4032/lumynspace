import type {
  BannerStyle,
  CodeMedia,
  CommunityRole,
  DmPolicy,
  FeedPrefs,
  FeedReason,
  ImageMedia,
  NotificationType,
  PollMedia,
  PostAudience,
  PostMedia,
  PostMode,
  ProfileWidgets,
  ReportReason,
} from "./database"

export type {
  BannerStyle,
  CodeMedia,
  CommunityRole,
  DmPolicy,
  FeedPrefs,
  FeedReason,
  ImageMedia,
  NotificationType,
  PollMedia,
  PostAudience,
  PostMedia,
  PostMode,
  ProfileWidgets,
  ReportReason,
}

export type User = {
  id: string
  username: string
  name: string
  avatarUrl?: string | null
  coverUrl?: string | null
  bio: string
  status: string
  location?: string
  website?: string
  joinedAt: string
  followers: number
  following: number
  postsCount: number
  verified?: boolean
  online?: boolean
  accentColor?: string
  profileTheme?: import("@/lib/profile-theme").ProfileTheme | null
  bannerStyle?: BannerStyle
  widgets?: ProfileWidgets
  statusExpiresAt?: string | null
  statusIcon?: string | null
  frame?: string | null
  frameExpiresAt?: string | null
  isPrivate?: boolean
  dmPolicy?: DmPolicy
}

export type Poll = {
  options: string[]
  votes: number[]
  votedIndex?: number | null
  endsAt?: string
}

export type Post = {
  project?: { id:string;title:string } | null
  buildContext?: { kind:import("@/lib/builders").BuildKind;question:string } | null
  id: string
  bookmarkCollectionId?: string | null
  clientKey?: string
  author: User
  community?: { slug: string; name: string } | null
  content: string
  media: PostMedia[]
  poll?: Poll | null
  createdAt: string
  lights: number
  lit: boolean
  replies: number
  reposts: number
  reposted: boolean
  repostedBy?: User | null
  reposters?: User[]
  feedRepostCount?: number
  feedActivityAt?: string
  replyContext?: Post | null
  quote?: Post | null
  edited?: boolean
  replyTo?: string | null
  mode: PostMode
  expiresAt?: string | null
  audience: PostAudience
  reason?: PostReason | null
  views?: number
}

export type PostReason = {
  type: FeedReason
  actor?: Pick<User, "id" | "username" | "name"> | null
  community?: { slug: string; name: string } | null
}

export type Community = {
  id: string
  slug: string
  name: string
  description: string
  coverUrl?: string | null
  avatarUrl?: string | null
  members: number
  postsPerDay: number
  isPrivate: boolean
  membersVisible?: boolean
  role?: CommunityRole | null
  requested?: boolean
  tags: string[]
  hue: number
}

export type ChatStorySnapshot = {
  id: string
  mediaUrl: string
  mime: string
  durationSec: number
  caption: string | null
  createdAt: string
  author: {
    id: string
    username: string
    name: string
    avatarUrl: string | null
  }
}

export type ChatAttachment = {
  kind: "image" | "file" | "audio" | "story"
  path: string
  name: string
  size: number
  mime: string
  width?: number
  height?: number
  duration?: number
  story?: ChatStorySnapshot
}

export type MessageReaction = { emoji: string; count: number; mine: boolean }

export type Story = {
  id: string
  mediaUrl: string
  mime: string
  durationSec: number
  caption: string | null
  createdAt: string
  seen: boolean
  viewCount: number
  lightCount: number
  reactionCount: number
  litByMe: boolean
  myReaction: string | null
}

export type StoryGroup = {
  author: Pick<User, "id" | "username" | "name" | "avatarUrl" | "verified" | "frame" | "frameExpiresAt">
  isMe: boolean
  stories: Story[]
}

export type StoryActor = Pick<User, "id" | "username" | "name" | "avatarUrl" | "verified">

export type StoryInsights = {
  views: { user: StoryActor; at: string }[]
  lights: { user: StoryActor; at: string }[]
  reactions: { emoji: string; users: StoryActor[] }[]
}

export type Message = {
  id: string
  senderId: string
  content: string
  createdAt: string
  replyTo?: string | null
  reactions?: MessageReaction[]
  attachments?: ChatAttachment[]
  editedAt?: string | null
  delivery?: "queued" | "sending" | "failed"
  deliveryError?: string
  systemEvent?: { kind: "joined" | "left" | "removed"; userId: string; name: string; actorId: string } | null
  forwardedFrom?: { userId: string; username: string; name: string } | null
}

export type Conversation = {
  preference?: { pinnedAt: string | null; archived: boolean; markedUnreadAt: string | null }
  id: string
  user: User
  messages: Message[]
  unread: number
  group?: { title: string; members: User[]; description?: string; avatarUrl?: string | null }
  createdBy?: string | null
  saved?: boolean
  lastReadAt?: string
  peerReadAt?: string | null
  firstUnread?: { id: string; createdAt: string } | null
  hasMoreBefore?: boolean
  hasMoreAfter?: boolean
}

export type Notification = {
  conversationId?: string | null
  id: string
  type: NotificationType
  actor: User
  postId?: string | null
  frameKey?: string | null
  count?: number
  preview?: string
  createdAt: string
  read: boolean
}

export type Trend = { tag: string; category: string; posts: number }

export type FeedTab = "for-you" | "following"

export type FeedPage = { posts: Post[]; nextCursor: number | null; nextBefore?: string | null }

export type FeedQuery = {
  cursor: number
  prefs: FeedPrefs
  exclude?: string[]
  hiddenAuthors?: string[]
  before?: string | null
}

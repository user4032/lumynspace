import type { FeedPrefs, ProfileWidgets, User } from "@/types"
import type { ProfileFeature, ProfileRow } from "@/types/database"
import { hiResAvatarUrl } from "@/lib/avatar"
import { readProfileTrack } from "@/lib/profile-track"
import { profileThemeFromWidgets } from "@/lib/profile-theme"

export const PUBLIC_PROFILE_COLUMNS =
  "id, username, display_name, avatar_url, cover_url, bio, status, status_expires_at, location, website, followers_count, following_count, posts_count, accent_color, banner_style, widgets, is_private, dm_policy, created_at, verified, frame, frame_expires_at"

export type PublicProfileRow = Pick<
  ProfileRow,
  | "id"
  | "username"
  | "display_name"
  | "avatar_url"
  | "cover_url"
  | "bio"
  | "status"
  | "status_expires_at"
  | "location"
  | "website"
  | "followers_count"
  | "following_count"
  | "posts_count"
  | "accent_color"
  | "banner_style"
  | "widgets"
  | "is_private"
  | "dm_policy"
  | "created_at"
  | "verified"
  | "frame"
  | "frame_expires_at"
>

export function readProfileFeature(raw: unknown): ProfileFeature | undefined {
  if (!raw || typeof raw !== "object") return
  const { kind, id } = raw as Partial<ProfileFeature>
  if ((kind === "post" || kind === "project") && typeof id === "string" && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) return { kind, id }
}

export function readWidgets(raw: unknown): ProfileWidgets {
  const w = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {}
  const top4 = Array.isArray(w.top4) ? w.top4.filter((x): x is string => typeof x === "string").slice(0, 4) : []
  const np = w.now_playing as { title?: unknown; artist?: unknown } | null | undefined
  const now_playing =
    np && typeof np.title === "string" && np.title ? { title: np.title, artist: typeof np.artist === "string" ? np.artist : "" } : null
  return { top4, now_playing, featured: readProfileFeature(w.featured), profile_track: readProfileTrack(w.profile_track) }
}

export function readFeedPrefs(raw: unknown): FeedPrefs {
  const p = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {}
  const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0.5)
  return { social: n(p.social), media: n(p.media) }
}

export function profileRowToUser(row: PublicProfileRow): User {
  return {
    id: row.id,
    username: row.username,
    name: row.display_name || row.username,
    avatarUrl: hiResAvatarUrl(row.avatar_url),
    coverUrl: row.cover_url,
    bio: row.bio ?? "",
    status: row.status ?? "",
    statusExpiresAt: row.status_expires_at,
    location: row.location || undefined,
    website: row.website || undefined,
    joinedAt: row.created_at,
    followers: row.followers_count ?? 0,
    following: row.following_count ?? 0,
    postsCount: row.posts_count ?? 0,
    accentColor: row.accent_color,
    profileTheme: profileThemeFromWidgets(row.widgets),
    bannerStyle: row.banner_style,
    widgets: readWidgets(row.widgets),
    isPrivate: row.is_private,
    dmPolicy: row.dm_policy,
    frame: (row as { frame?: string | null }).frame ?? null,
    frameExpiresAt: (row as { frame_expires_at?: string | null }).frame_expires_at ?? null,
    verified: row.verified ?? false,
  }
}

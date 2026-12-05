import { validPostMediaPath } from "@/lib/media-path"

export const PROFILE_AUDIO_BUCKET = "profile-audio"
export const PROFILE_AUDIO_LIMIT = 10 * 1024 * 1024
export type ProfileTrack = { title: string; artist?: string; path: string; cover?: string }

export function readProfileTrack(value: unknown): ProfileTrack | undefined {
  if (!value || typeof value !== "object") return
  const { title, artist, path, cover } = value as Partial<ProfileTrack>
  if (typeof title !== "string" || !title.trim() || title.length > 100 || typeof path !== "string" || !validPostMediaPath(path.split("/"))) return
  if (cover !== undefined && (typeof cover !== "string" || !validPostMediaPath(cover.split("/")) || cover.split("/")[0] !== path.split("/")[0])) return
  if (artist !== undefined && (typeof artist !== "string" || artist.length > 100)) return
  return { title: title.trim(), path, ...(artist?.trim() ? { artist: artist.trim() } : {}), ...(cover ? { cover } : {}) }
}

export function profileTrackUrl(path: string) {
  return `/api/media/profile-audio/${path.split("/").map(encodeURIComponent).join("/")}`
}

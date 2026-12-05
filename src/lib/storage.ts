"use client"

import { getSupabaseBrowserClient } from "@/lib/supabase/client"
import { isPrivatePostMediaEnabled } from "@/lib/env"
import { AUDIO_ACCEPT, audioExtension, audioMime, audioUploadBody } from "@/lib/audio-media"
import { normalizeGifFile } from "@/lib/gif-media"

export type MediaBucket = "avatars" | "covers" | "post-media" | "community-media"

const LIMITS: Record<MediaBucket, number> = {
  avatars: 5 * 1024 * 1024,
  covers: 5 * 1024 * 1024,
  "post-media": 10 * 1024 * 1024,
  "community-media": 5 * 1024 * 1024,
}
const TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"]
export const IMAGE_ACCEPT = TYPES.join(",")
export const VIDEO_TYPES = ["video/mp4", "video/webm", "video/quicktime"]
export const VIDEO_LIMIT = 50 * 1024 * 1024
export const POST_MEDIA_ACCEPT = [...TYPES, ...VIDEO_TYPES, AUDIO_ACCEPT].join(",")
export const isVideoFile = (file: File) => VIDEO_TYPES.includes(file.type)

export type UploadResult = { ok: true; url: string; path: string } | { ok: false; error: string }

export async function uploadImage(bucket: MediaBucket, file: File): Promise<UploadResult> {
  file = normalizeGifFile(file)
  const supabase = getSupabaseBrowserClient()
  if (!supabase) return { ok: false, error: "Завантаження доступне лише з Supabase" }
  const video = bucket === "post-media" && isVideoFile(file)
  const audio = bucket === "post-media" ? audioMime(file.type, file.name) : undefined
  if (video && file.size > VIDEO_LIMIT) return { ok: false, error: "Відео завелике (максимум 50 МБ)" }
  if (!video && !audio && (!TYPES.includes(file.type) || (bucket !== "post-media" && bucket !== "avatars" && file.type === "image/gif")))
    return { ok: false, error: "Підтримуються JPG, PNG, WebP" + (bucket === "post-media" || bucket === "avatars" ? " і GIF" : "") }
  if (!video && file.size > LIMITS[bucket]) return { ok: false, error: `Файл завеликий (максимум ${LIMITS[bucket] / 1024 / 1024} МБ)` }

  const { data: claims } = await supabase.auth.getClaims()
  const uid = claims?.claims?.sub as string | undefined
  if (!uid) return { ok: false, error: "Увійдіть, щоб завантажувати фото" }

  const ext = (file.type.split("/")[1] ?? "jpg").replace("jpeg", "jpg").replace("quicktime", "mov")
  const path = `${uid}/${crypto.randomUUID()}.${audio ? audioExtension(audio) : ext}`
  const { error } = await supabase.storage.from(bucket).upload(path, audio ? audioUploadBody(file, audio) : file, { contentType: audio ?? file.type, cacheControl: "31536000", upsert: false })
  if (error) return { ok: false, error: error.message }
  if (bucket === "post-media" && isPrivatePostMediaEnabled) return { ok: true, url: `/api/media/post-media/${path}`, path }
  const { data } = supabase.storage.from(bucket).getPublicUrl(path)
  return { ok: true, url: data.publicUrl, path }
}

export function videoSize(file: File): Promise<{ width: number; height: number }> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file)
    const v = document.createElement("video")
    v.preload = "metadata"
    v.onloadedmetadata = () => {
      resolve({ width: v.videoWidth || 1280, height: v.videoHeight || 720 })
      URL.revokeObjectURL(url)
    }
    v.onerror = () => {
      resolve({ width: 1280, height: 720 })
      URL.revokeObjectURL(url)
    }
    v.src = url
  })
}

export function imageSize(file: File): Promise<{ width: number; height: number }> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file)
    const img = new window.Image()
    img.onload = () => {
      resolve({ width: img.naturalWidth || 1200, height: img.naturalHeight || 800 })
      URL.revokeObjectURL(url)
    }
    img.onerror = () => {
      resolve({ width: 1200, height: 800 })
      URL.revokeObjectURL(url)
    }
    img.src = url
  })
}

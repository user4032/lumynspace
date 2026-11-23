import type { PostMedia } from "@/types"
import { validPostMediaPath } from "./media-path"

export function postPreviewMedia(media: PostMedia[]) {
  const visual = media.filter(item => item.type === "image" || item.type === "video")
  const first = visual[0]
  if (!first) return null
  return { kind: first.type, url: first.url, poster: first.type === "image" ? first.url : first.poster ?? null, count: visual.length }
}

export function shareMediaPath(value: string, projectUrl: string) {
  try {
    const prefix = "/api/media/post-media/"
    let path: string
    if (value.startsWith(prefix)) path = value.slice(prefix.length)
    else {
      const url = new URL(value), project = new URL(projectUrl), publicPrefix = "/storage/v1/object/public/post-media/"
      if (url.protocol !== "https:" || url.origin !== project.origin || !url.pathname.startsWith(publicPrefix) || url.username || url.password || url.search || url.hash) return null
      path = url.pathname.slice(publicPrefix.length)
    }
    const parts = decodeURIComponent(path).split("/")
    return validPostMediaPath(parts) ? parts.join("/") : null
  } catch { return null }
}

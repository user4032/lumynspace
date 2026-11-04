import type { PostAudience, PostMode } from "@/types"

export type PostDraft = {
  text: string; image: string | null; code: { lang: string; code: string } | null; poll: string[] | null
  mode: PostMode; audience: PostAudience; circleId: string | null
  imageMeta: { width: number; height: number; video?: boolean; mime?: string } | null
  request?: { id: string; signature: string } | null
}

export function validPostDraft(value: unknown): value is PostDraft {
  if (!value || typeof value !== "object") return false
  const v = value as PostDraft
  return typeof v.text === "string" && v.text.length <= 2000 && (v.image === null || (typeof v.image === "string" && v.image.length <= 4000)) &&
    (v.code === null || (typeof v.code?.lang === "string" && typeof v.code.code === "string" && v.code.code.length <= 50000)) &&
    (v.poll === null || (Array.isArray(v.poll) && v.poll.length <= 4 && v.poll.every(p => typeof p === "string" && p.length <= 40))) &&
    ["permanent", "glow"].includes(v.mode) && ["public", "close_friends", "circle"].includes(v.audience) &&
    (v.circleId === null || typeof v.circleId === "string") &&
    (v.imageMeta === null || (typeof v.imageMeta === "object" && Number.isFinite(v.imageMeta.width) && Number.isFinite(v.imageMeta.height))) &&
    (v.request == null || (typeof v.request.id === "string" && /^[0-9a-f-]{36}$/i.test(v.request.id) && typeof v.request.signature === "string" && v.request.signature.length <= 100000))
}

/** JSONB reorders object keys; compare JSON values with a stable representation. */
export function requestFingerprint(value: unknown): string {
  return JSON.stringify(value, (_key, item) => item && typeof item === "object" && !Array.isArray(item)
    ? Object.fromEntries(Object.keys(item).sort().map(key => [key, item[key]])) : item)
}

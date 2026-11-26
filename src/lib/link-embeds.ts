
const PROFILE_HOSTS = new Set(["lumyn.space", "www.lumyn.space"])
const HANDLE = /^[a-z0-9_]{1,24}$/i
const URL_RE = /https?:\/\/[^\s<>"'`]+/gi
const POST_ID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}"
const POST_PATH_RE = new RegExp(`^/post/(${POST_ID})/?$`, "i")
const RELATIVE_POST_RE = new RegExp(`/post/(${POST_ID})/?(?:[?#][^\\s<>"')\\]]*)?(?=$|[\\s<>"')\\],.;!?])`, "gi")
const TRAILING_PUNCTUATION_RE = /[.,;:!?)\]}"']+$/

export function postIdFromUrl(raw: string): string | null {
  try {
    const url = new URL(raw)
    if (url.protocol !== "https:" || !PROFILE_HOSTS.has(url.hostname.toLowerCase()) || url.username || url.password || url.port) return null
    return POST_PATH_RE.exec(url.pathname)?.[1]?.toLowerCase() ?? null
  } catch { return null }
}
export function postIdFromReference(raw: string): string | null {
  const value = raw.trim().replace(TRAILING_PUNCTUATION_RE, "")
  if (value.startsWith("/")) {
    try {
      const url = new URL(value, "https://lumyn.space")
      return url.origin === "https://lumyn.space" ? POST_PATH_RE.exec(url.pathname)?.[1]?.toLowerCase() ?? null : null
    } catch { return null }
  }
  return postIdFromUrl(value)
}
export function firstPostLinkId(text: string): string | null {
  const found: { index: number; id: string }[] = []
  for (const match of text.matchAll(URL_RE)) {
    const index = match.index ?? 0
    const id = postIdFromReference(match[0])
    if (id) found.push({ index, id })
  }
  for (const match of text.matchAll(RELATIVE_POST_RE)) {
    const index = match.index ?? 0
    const before = text[index - 1] ?? ""
    if (/[a-z0-9/]/i.test(before)) continue
    found.push({ index, id: match[1]!.toLowerCase() })
  }
  found.sort((a, b) => a.index - b.index)
  return found[0]?.id ?? null
}
export function plainPostLinkPreviewId(post: {
  id: string
  content: string
  media: readonly unknown[]
  poll?: unknown
  quote?: unknown
  project?: unknown
  buildContext?: unknown
}): string | null {
  if (post.media.length || post.poll || post.quote || post.project || post.buildContext) return null
  const id = firstPostLinkId(post.content)
  return id && id !== post.id ? id : null
}
export function firstPostUrl(text: string): string | null {
  for (const raw of text.match(URL_RE) ?? []) {
    const url = raw.replace(TRAILING_PUNCTUATION_RE, "")
    if (postIdFromUrl(url)) return url
  }
  return null
}

export function profileHandleFromUrl(raw: string): string | null {
  try {
    const url = new URL(raw)
    if (!PROFILE_HOSTS.has(url.hostname.toLowerCase())) return null
    const segments = decodeURIComponent(url.pathname).split("/").filter(Boolean)
    if (segments.length !== 1) return null
    const handle = segments[0].replace(/^@/, "").toLowerCase()
    return HANDLE.test(handle) ? handle : null
  } catch {
    return null
  }
}

export function firstProfileUrl(text: string): string | null {
  for (const raw of text.match(URL_RE) ?? []) {
    const url = raw.replace(/[.,;:!?)\]}"']+$/, "")
    if (profileHandleFromUrl(url)) return url
  }
  return null
}

export type TextPart = { text: string; href?: string }

const LINKIFY_RE = /(?:https?:\/\/|www\.)[^\s<>"'`]+/gi

export function linkifyText(text: string): TextPart[] {
  const parts: TextPart[] = []
  let last = 0
  for (const match of text.matchAll(LINKIFY_RE)) {
    const index = match.index ?? 0
    const raw = match[0]
    const trailing = raw.match(/[.,;:!?)\]}"']+$/)?.[0] ?? ""
    const url = trailing ? raw.slice(0, -trailing.length) : raw
    if (index > last) parts.push({ text: text.slice(last, index) })
    if (url) {
      parts.push({ text: url, href: /^https?:\/\//i.test(url) ? url : `https://${url}` })
    }
    if (trailing) parts.push({ text: trailing })
    last = index + raw.length
  }
  if (last < text.length) parts.push({ text: text.slice(last) })
  return parts
}

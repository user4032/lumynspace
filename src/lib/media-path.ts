const UID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export function validPostMediaPath(parts: string[]) {
  return parts.length === 2 && UID.test(parts[0]) && /^[a-z0-9][a-z0-9._-]{0,159}$/i.test(parts[1]) && !parts[1].includes("..")
}

export function protectedPostMediaUrl(value: string, supabaseUrl: string, enabled = true) {
  if (!enabled || value.startsWith("/api/media/post-media/")) return value
  try {
    const url = new URL(value)
    const project = new URL(supabaseUrl)
    const prefix = "/storage/v1/object/public/post-media/"
    if (url.origin !== project.origin || !url.pathname.startsWith(prefix)) return value
    const parts = decodeURIComponent(url.pathname.slice(prefix.length)).split("/")
    return validPostMediaPath(parts) ? `/api/media/post-media/${parts.map(encodeURIComponent).join("/")}` : value
  } catch { return value }
}

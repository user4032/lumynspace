export function profileWebsite(raw: unknown): string | null {
  if (typeof raw !== "string") return null
  const value = raw.trim()
  if (!value) return ""
  if (/^[a-z][a-z\d+.-]*:/i.test(value) && !/^https?:\/\//i.test(value)) return null
  try {
    const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`)
    if (!["https:", "http:"].includes(url.protocol) || !url.hostname || url.username || url.password || url.href.length > 120) return null
    return url.href
  } catch { return null }
}

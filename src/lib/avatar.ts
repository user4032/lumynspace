export function hiResAvatarUrl(url: string | null | undefined): string | null {
  if (!url) return url ?? null
  try {
    const host = new URL(url).hostname.toLowerCase()
    if (host === "lh3.googleusercontent.com" || host.endsWith(".googleusercontent.com")) {
      return url.replace(/=(?:s\d+(?:-c)?|w\d+-h\d+)(?:-[a-z0-9]+)*(?=$|[?&#])/i, "=s512-c")
    }
  } catch {
  }
  return url
}

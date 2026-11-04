import { getSupabaseServerClient } from "@/lib/supabase/server"
import { getSupabaseAdminClient } from "@/lib/supabase/admin"
import { validPostMediaPath } from "@/lib/media-path"

export async function GET(request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params
  if (!validPostMediaPath(path)) return new Response(null, { status: 404 })
  const client = await getSupabaseServerClient()
  if (!client) return new Response(null, { status: 503 })
  const name = path.join("/")
  const { data: allowed, error } = await client.rpc("can_access_post_media", { p_name: name })
  // No service-role access until the caller's own RLS-aware authorization succeeds.
  if (error || allowed !== true) return new Response(null, { status: 404, headers: { "Cache-Control": "private, no-store" } })
  const admin = getSupabaseAdminClient()
  if (!admin) return new Response(null, { status: 503 })
  const signed = await admin.storage.from("post-media").createSignedUrl(name, 60)
  if (signed.error || !signed.data) return new Response(null, { status: 404 })
  try {
    const range = request.headers.get("range")
    if (range && !/^bytes=(?:\d+-\d*|-\d+)$/.test(range)) return new Response(null, { status: 416 })
    const response = await fetch(signed.data.signedUrl, { headers: range ? { Range: range } : undefined, cache: "no-store", signal: request.signal })
    if (!response.ok) {
      await response.body?.cancel()
      return new Response(null, { status: [404, 416].includes(response.status) ? response.status : 502 })
    }
    const mime = response.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase()
    // Never turn user-uploaded HTML/SVG into executable content on the app origin.
    if (!mime || !["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif", "video/mp4", "video/webm", "video/quicktime"].includes(mime)) {
      await response.body?.cancel()
      return new Response(null, { status: 415, headers: { "Cache-Control": "private, no-store" } })
    }
    const headers = new Headers({ "Cache-Control": "private, no-store", "Vary": "Cookie", "X-Content-Type-Options": "nosniff" })
    for (const key of ["Content-Type", "Content-Length", "Content-Range", "Accept-Ranges"]) {
      const value = response.headers.get(key)
      if (value) headers.set(key, value)
    }
    return new Response(response.body, { status: response.status, headers })
  } catch { return new Response(null, { status: 502 }) }
}

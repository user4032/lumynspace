import { getSupabaseServerClient } from "@/lib/supabase/server"
import { validPostMediaPath } from "@/lib/media-path"
import { PROFILE_AUDIO_BUCKET } from "@/lib/profile-track"

export async function GET(_request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params
  const headers = { "Cache-Control": "private, no-store", Vary: "Cookie" }
  if (!validPostMediaPath(path)) return new Response(null, { status: 404, headers })
  const client = await getSupabaseServerClient()
  if (!client) return new Response(null, { status: 503, headers })
  const result = await client.storage.from(PROFILE_AUDIO_BUCKET).createSignedUrl(path.join("/"), 120)
  if (result.error || !result.data) return new Response(null, { status: 404, headers })
  return new Response(null, { status: 307, headers: { ...headers, Location: result.data.signedUrl } })
}

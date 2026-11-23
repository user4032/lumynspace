import "server-only"
import { getSupabaseServerClient } from "./supabase/server"
import { getSupabaseAdminClient } from "./supabase/admin"
import { SUPABASE_URL } from "./env"
import { shareMediaPath } from "./post-preview-media"

export async function shareMediaImage(value: string | null): Promise<string | null> {
  if (!value) return null
  const path = shareMediaPath(value, SUPABASE_URL)
  if (!path) return null
  try {
    const client = await getSupabaseServerClient()
    if (!client) return null
    const allowed = await client.rpc("can_access_post_media", { p_name: path })
    if (allowed.error || allowed.data !== true) return null
    const admin = getSupabaseAdminClient()
    if (!admin) return null
    const signed = await admin.storage.from("post-media").createSignedUrl(path, 30)
    if (signed.error || !signed.data) return null
    const response = await fetch(signed.data.signedUrl, { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(5000) })
    const type = response.headers.get("content-type")?.split(";")[0]
    if (!response.ok || !type || !/^image\/(png|jpeg|gif|webp)$/.test(type) || Number(response.headers.get("content-length")) > 10 * 1024 * 1024 || !response.body) { await response.body?.cancel(); return null }
    const reader = response.body.getReader(), chunks: Uint8Array[] = []
    let length = 0
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      length += value.byteLength
      if (length > 10 * 1024 * 1024) { await reader.cancel(); return null }
      chunks.push(value)
    }
    return `data:${type};base64,${Buffer.concat(chunks).toString("base64")}`
  } catch { return null }
}

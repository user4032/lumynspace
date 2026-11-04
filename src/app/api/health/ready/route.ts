import { connection } from "next/server"
import { isSupabaseConfigured, SUPABASE_ANON_KEY, SUPABASE_URL } from "@/lib/env"

export async function GET() {
  await connection()
  let ready = false
  if (isSupabaseConfigured) {
    try {
      const response = await fetch(`${SUPABASE_URL}/rest/v1/updates?select=id&status=eq.published&limit=1`, {
        headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` },
        cache: "no-store", signal: AbortSignal.timeout(5000),
      })
      ready = response.ok
      await response.body?.cancel()
    } catch { /* Report availability without returning credentials or upstream errors. */ }
  }
  return Response.json({ status: ready ? "ready" : "unavailable" }, { status: ready ? 200 : 503, headers: { "Cache-Control": "no-store" } })
}

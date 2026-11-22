import { createClient } from "@supabase/supabase-js"

const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/+$/, "")
const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
if (!url || !key) throw new Error("Publication worker configuration missing")
const client = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
  global: { fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(45000) }) },
})
let published = 0, failed = 0
try {
  const deadline = Date.now() + 50000
  for (let batch = 0; batch < 5 && Date.now() < deadline; batch++) {
    const result = await client.rpc("publish_due_publications", { p_limit: 20 })
    if (result.error) {
      console.error(JSON.stringify({ event: "publication_worker_failed", code: result.error.code ?? "unknown" }))
      process.exitCode = 1
      break
    }
    const count = Number(result.data?.published ?? 0), errors = Number(result.data?.failed ?? 0)
    published += count; failed += errors
    if (count + errors < 20) break
  }
  console.log(JSON.stringify({ event: "publication_worker_finished", published, failed }))
  if (failed) process.exitCode = 1
} catch {
  console.error(JSON.stringify({ event: "publication_worker_failed", code: "connection_failed" }))
  process.exitCode = 1
}

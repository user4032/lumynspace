import { createClient } from "@supabase/supabase-js"
import { processDeletionJob } from "./lib/account-deletion.mjs"

if (process.env.ACCOUNT_DELETION_JOBS_ENABLED !== "1") {
  console.log(JSON.stringify({ event: "deletion_worker_disabled" }))
  process.exit(0)
}
const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/rest\/v1\/?$/, "").replace(/\/+$/, "")
const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
if (!url || !key) throw new Error("Deletion worker credentials are not configured")
const client = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
  global: { fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(30000) }) },
})
const limit = Math.min(Number(process.env.DELETION_BATCH_SIZE) || 10, 50)
let completed = 0, failed = 0
for (let i = 0; i < limit; i++) {
  const claimed = await client.rpc("claim_account_deletion")
  if (claimed.error) throw new Error(`Deletion claim failed (${claimed.error.code ?? "unknown"})`)
  const job = claimed.data?.[0]
  if (!job) break
  const errorCode = await processDeletionJob(client, job)
  if (errorCode === "lease_lost") { failed++; continue }
  const finished = await client.rpc("finish_account_deletion", { p_job: job.job_id, p_lease: job.lease, p_error: errorCode })
  if (finished.error) { failed++; console.error(JSON.stringify({ event: "deletion_finalize_failed", code: finished.error.code ?? "unknown" })); continue }
  if (errorCode) failed++; else completed++
}
console.log(JSON.stringify({ event: "deletion_worker_finished", completed, failed }))
if (failed) process.exitCode = 1

const CODES = new Set(["lease_lost", "file_listing_failed", "file_removal_failed", "auth_removal_failed", "cleanup_batch_limit"])

/** Storage API removes bytes first; Auth deletion is allowed only after an empty listing and renewed lease. */
export async function processDeletionJob(client, job) {
  async function renew() {
    const result = await client.rpc("renew_account_deletion", { p_job: job.job_id, p_lease: job.lease })
    if (result.error || result.data !== true) throw new Error("lease_lost")
  }
  try {
    for (let batch = 0; ; batch++) {
      if (batch >= 100) throw new Error("cleanup_batch_limit")
      await renew()
      const files = await client.rpc("account_deletion_files", { p_job: job.job_id, p_lease: job.lease })
      if (files.error || !Array.isArray(files.data)) throw new Error("file_listing_failed")
      if (!files.data.length) break
      const buckets = new Map()
      for (const file of files.data) buckets.set(file.bucket_id, [...(buckets.get(file.bucket_id) ?? []), file.name])
      for (const [bucket, paths] of buckets) {
        const result = await client.storage.from(bucket).remove(paths)
        if (result.error) throw new Error("file_removal_failed")
      }
    }
    await renew()
    const result = await client.auth.admin.deleteUser(job.user_id)
    if (result.error && result.error.status !== 404 && result.error.code !== "user_not_found") throw new Error("auth_removal_failed")
    return null
  } catch (error) { return CODES.has(error?.message) ? error.message : "cleanup_failed" }
}

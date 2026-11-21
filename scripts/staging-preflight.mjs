import { STAGING_REF } from "./lib/staging-config.mjs"
import { openStagingClient, safeStagingError } from "./lib/staging-client.mjs"

let client
try {
  client = await openStagingClient()
  await client.query("begin read only")
  const { rows: [result] } = await client.query(`
    select current_database() as database, current_setting('server_version') as version,
      (select count(*)::int from pg_tables where schemaname='public') as public_tables,
      (select count(*)::int from auth.users) as auth_users,
      (select count(*)::int from storage.objects) as storage_objects
  `)
  await client.query("rollback")
  console.log(JSON.stringify({ event: "staging_preflight_verified", ref: STAGING_REF, tlsVerified: true, ...result }))
} catch (error) {
  console.error(JSON.stringify({ event: "staging_preflight_failed", code: safeStagingError(error) }))
  process.exitCode = 1
} finally { if (client) await client.end().catch(() => {}) }

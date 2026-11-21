import { pathToFileURL } from "node:url"
import { resolve } from "node:path"
import { stagingDatabaseConfig, STAGING_REF } from "./lib/staging-config.mjs"

let client
try {
  process.loadEnvFile(".env.staging.local")
  const config = stagingDatabaseConfig(process.env)
  const { default: pg } = await import(pathToFileURL(resolve("node_modules/.lumyn-staging-tools/node_modules/pg/lib/index.js")).href)
  client = new pg.Client(config)
  await client.connect()
  if (!client.connection.stream.encrypted || !client.connection.stream.authorized) throw new Error("staging_tls_required")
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
  const known = new Set(["staging_project_mismatch", "staging_connection_mismatch", "staging_password_missing", "staging_tls_required"])
  const safeCode = known.has(error.message) ? error.message : /^[A-Z0-9_]{2,40}$/.test(error.code || "") ? error.code : "connection_failed"
  console.error(JSON.stringify({ event: "staging_preflight_failed", code: safeCode }))
  process.exitCode = 1
} finally { if (client) await client.end().catch(() => {}) }

import { pathToFileURL } from "node:url"
import { resolve } from "node:path"
import { readFile } from "node:fs/promises"
import { X509Certificate } from "node:crypto"
import { stagingDatabaseConfig } from "./staging-config.mjs"

export async function openStagingClient() {
  process.loadEnvFile(".env.staging.local")
  const config = stagingDatabaseConfig(process.env)
  const ca = await readFile(new URL("../../supabase/certs/prod-ca-2021.crt", import.meta.url), "utf8")
  if (new X509Certificate(ca).fingerprint256 !== "80:70:25:AD:50:D4:ED:21:9D:2C:9C:7D:29:9C:00:4F:82:4E:B0:0C:F7:F6:5A:FE:F6:07:D0:7B:72:E6:CA:FA") throw new Error("staging_certificate_mismatch")
  config.ssl.ca = ca
  const { default: pg } = await import(pathToFileURL(resolve("node_modules/.lumyn-staging-tools/node_modules/pg/lib/index.js")).href)
  const client = new pg.Client(config)
  try {
    await client.connect()
    if (!client.connection.stream.encrypted || !client.connection.stream.authorized) throw new Error("staging_tls_required")
    return client
  } catch (error) { await client.end().catch(() => {}); throw error }
}

export function safeStagingError(error) {
  const known = new Set(["staging_project_mismatch", "staging_connection_mismatch", "staging_password_missing", "staging_tls_required", "staging_certificate_mismatch", "staging_not_empty", "staging_migration_changed"])
  return known.has(error.message) ? error.message : /^[A-Z0-9_]{2,40}$/.test(error.code || "") ? error.code : "operation_failed"
}

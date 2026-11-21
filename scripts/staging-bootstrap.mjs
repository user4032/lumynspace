import { readdir, readFile } from "node:fs/promises"
import { createHash } from "node:crypto"
import { openStagingClient, safeStagingError } from "./lib/staging-client.mjs"
import { STAGING_REF } from "./lib/staging-config.mjs"

let client, migration = "environment"
try {
  client = await openStagingClient()
  const { rows: [state] } = await client.query(`select to_regclass('lumyn_private.staging_migrations') is not null as initialized,
    (select count(*)::int from pg_tables where schemaname='public') as tables,
    (select count(*)::int from auth.users) as users,
    (select count(*)::int from storage.objects) as objects`)
  if (!state.initialized && (state.tables || state.users || state.objects)) throw new Error("staging_not_empty")
  await client.query(`begin; create schema if not exists lumyn_private;
    revoke all on schema lumyn_private from public,anon,authenticated;
    create table if not exists lumyn_private.staging_migrations(name text primary key,sha256 text not null,applied_at timestamptz not null default now());
    revoke all on lumyn_private.staging_migrations from public,anon,authenticated; commit;`)
  const directory = new URL("../supabase/migrations/", import.meta.url)
  const files = (await readdir(directory)).filter(name => /^\d{4}_.+\.sql$/.test(name)).sort()
  const applied = []
  for (migration of files) {
    const original = await readFile(new URL(migration, directory), "utf8")
    const hash = createHash("sha256").update(original).digest("hex")
    const { rows: [previous] } = await client.query("select sha256 from lumyn_private.staging_migrations where name=$1", [migration])
    if (previous) { if (previous.sha256 !== hash) throw new Error("staging_migration_changed"); continue }
    let sql = original.trim()
    if (/^begin;/i.test(sql) && /commit;$/i.test(sql)) sql = sql.replace(/^begin;\s*/i, "").replace(/\s*commit;$/i, "")
    const enumAdditions = sql.match(/^alter type public\.[a-z_]+ add value if not exists '[a-z_]+';\r?$/gm) || []
    for (const statement of enumAdditions) { await client.query(statement); sql = sql.replace(statement, "") }
    await client.query("begin")
    try {
      await client.query(sql)
      await client.query("insert into lumyn_private.staging_migrations(name,sha256) values($1,$2)", [migration, hash])
      await client.query("commit")
    } catch (error) { await client.query("rollback"); throw error }
    applied.push(migration)
    console.log(JSON.stringify({ event: "staging_migration_applied", migration }))
  }
  migration = "staging-api-grants.sql"
  await client.query(await readFile(new URL("../supabase/staging-api-grants.sql", import.meta.url), "utf8"))
  console.log(JSON.stringify({ event: "staging_bootstrap_completed", ref: STAGING_REF, applied: applied.length, total: files.length, apiGrants: "rls_reads_policy_writes" }))
} catch (error) {
  console.error(JSON.stringify({ event: "staging_bootstrap_failed", migration, code: safeStagingError(error), position: error.position }))
  process.exitCode = 1
} finally { if (client) await client.end().catch(() => {}) }

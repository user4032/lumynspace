import { readFile, writeFile } from "node:fs/promises"

const names = ["0030_verified_sessions.sql", "0031_post_media_access.sql", "0032_account_deletion_jobs.sql", "0033_write_limits.sql"]
const snapshot = await readFile(new URL("../supabase/hardening-schema-snapshot.sql", import.meta.url), "utf8")
const sources = await Promise.all(names.map(async name => {
  const text = await readFile(new URL(`../supabase/migrations/${name}`, import.meta.url), "utf8")
  return `${text.replace(/^\s*(begin|commit);\s*$/gim, "").trim()}\n`
}))
await writeFile(new URL("../supabase/apply-hardening.sql", import.meta.url), `begin;\n${snapshot}\n${sources.join("\n")}\ncommit;\n`)
const guard = sources.at(-1).match(/create or replace function public\.lumyn_request_guard\(\)[\s\S]*?end \$\$;/)?.[0]
if (!guard) throw new Error("Request guard missing from write-limit migration")
await writeFile(new URL("../supabase/fix-read-only-rpc.sql", import.meta.url), `begin;\n${guard}\nnotify pgrst, 'reload schema';\ncommit;\n`)

# Hosted validation environment

On 21 November 2026 the owner created **Lumyn staging**, project `wzlwxqacoqjzxmkholpu`, in the existing Free organization, Europe / Ireland. The dashboard reported Healthy. This is a separate project; its default branch label `main — PRODUCTION` belongs to that separate project and does not make it the live Lumyn database. Live Lumyn continues to use `vzsybzyqxoevasljkwne`.

The owner supplied the database password in the ignored local configuration. A verified TLS preflight confirmed the new database was empty. All 39 source migrations are now applied, with 43 public tables, RLS enabled on all of them and a security-invoker feed view. Re-running the bootstrap applies zero existing migrations. On 21–22 November, native restoration into local isolation and real staging Auth, Storage, media-proxy, deletion and chat Realtime checks passed within the boundaries below. Production private-media and deletion flags remain disabled until the remaining gates in [hardening-rollout.md](./hardening-rollout.md) pass.

## Connection preflight

The owner enters the newly created **staging database password** in `.env.staging.local`. This is the password from project creation or Database password reset, not the Google/GitHub account password. Do not put credentials in chat, commits, command arguments or logs. Git ignores this file and the release packager excludes it.

The local configuration uses:

```dotenv
LUMYN_STAGING_REF=wzlwxqacoqjzxmkholpu
LUMYN_STAGING_DB_HOST=aws-1-eu-west-1.pooler.supabase.com
LUMYN_STAGING_DB_PORT=5432
LUMYN_STAGING_DB_USER=postgres.wzlwxqacoqjzxmkholpu
LUMYN_STAGING_DB_NAME=postgres
LUMYN_STAGING_DB_PASSWORD=
```

Use single quotes around a password containing spaces or `#`. Preserve the password exactly.

The local-only tools directory is ignored:

```powershell
$env:npm_config_cache=Join-Path (Get-Location) 'node_modules/.lumyn-restore-npm-cache'
npm install --prefix node_modules/.lumyn-staging-tools --no-save --package-lock=false --ignore-scripts --no-fund --no-audit pg@8.23.1
node scripts/staging-preflight.mjs
```

The preflight is read-only. It pins the separate project, database host, session-pooler port and username before making a connection. TLS certificate verification is mandatory. Supabase's official dashboard links to the CA distributed in `supabase/certs/prod-ca-2021.crt`; the connector also checks its SHA-256 certificate fingerprint. Its output is limited to counts, server version, database name and safe error codes. No SQL mutation, Auth session creation, Storage upload or destructive test is performed by the preflight. `tests/staging-config.test.mjs` verifies refusal of production, mixed destinations and absent credentials without connecting to any service.

`node scripts/staging-bootstrap.mjs` is a separate mutating tool restricted to this staging destination. Its first initialization requires an empty environment, and it records migration hashes in a private ledger. Enum additions commit before definitions that use them. Existing migration hashes cannot silently change. The tool never runs as part of production deployment.

The new project's automatic API grants are disabled. `supabase/staging-api-grants.sql` therefore sets up RLS-protected reads and grants authenticated insert/delete only where a matching permissive policy exists. Existing column-limited updates are preserved; it never grants blanket authenticated UPDATE or TRUNCATE. The setup refuses unprotected public tables and views without security-invoker behavior. It retains a private schema boundary and does not enable automatic grants for future tables. The isolated PostgreSQL regression checks row filtering, forbidden admin-column changes, denied anonymous writes/TRUNCATE/private reads, allowed username changes and a fail-closed unprotected-table case.

## Observed validation, 21–22 November 2026

The three persistent fixtures are synthetic owner/viewer/admin accounts with `example.invalid` addresses. No production account or private production file was copied. Actual password login and viewer-scoped Data API requests passed. After an initial automatic-review rejection, the owner explicitly authorized reading the existing Secret key of **Lumyn staging only**. It was saved only in ignored `.env.staging.local`, never printed or included in a release. No key was created or rotated. Tests use the pinned staging URL and database destination.

### Native database and file recovery

PostgreSQL 17.12 `pg_dump` produced a custom-format backup of `public`, `auth`, `storage` and `lumyn_private`; `pg_dumpall --roles-only --no-role-passwords` saved roles separately. The source connection verified the Supabase CA and hostname. Database and one private Storage object's actual bytes were backed up separately in 23.1 seconds. Files and manifests remain in ignored `node_modules/.lumyn-staging-backups`; this local copy is neither an offsite backup nor a backup of production.

A separate local PostgreSQL 17.12 instance bound only to `127.0.0.1`, with a generated local SCRAM password, restored the native dump in approximately 21.3 seconds including metadata checks. Supabase's bootstrap grantor is `supabase_admin`: the isolated cluster uses the same bootstrap role, omitting only its duplicate `CREATE ROLE` statement from the roles restore input. Original object owners and ACLs were restored; `--no-owner` and `--no-privileges` were not used. Required `extensions` dependencies were installed separately. The local instance was stopped after validation.

Restored counts: three Auth users, three profiles, one post, one Storage metadata object and 43 public tables with RLS. Semantic comparison with staging matched 89 relations, 136 function definitions/owners/ACLs, 197 policies, 46 column ACLs and 24 role memberships. ACL comparison expands implicit defaults and sorts entries; different ACL array order is not treated as a permission change. It includes grantors and grant options.

The fixture owner's credential was temporarily changed, the old password was confirmed rejected through actual Supabase Auth, then its encrypted password was recovered from the native restore and actual Auth login succeeded again. The 66,606-byte private object was removed through Storage API, confirmed absent, restored from backed-up bytes and downloaded with its SHA-256 unchanged. This proves credential and object recovery from the dump; it does **not** prove a complete managed Supabase project/Auth configuration restore, a production restore time or recovery of an already-deleted account.

### Real service checks

| Check | Observed result |
| --- | --- |
| TOTP | Incorrect code rejected; correct code accepted. Verified factor removed from disposable fixture afterward. |
| Pending MFA | Original `aal1` token: Data API 403, owned Storage object 400. Verified `aal2`: both 200. |
| Actual Next media route against staging | Owner and close friend: 200 with matching bytes; guest/stranger/blocked/removed friend: 404. Logout: 307 to login. |
| Media transport | Image byte range: 206 and exactly 16 bytes; multiple ranges rejected with 416; successful responses use `private, no-store` and `Vary: Cookie`. A two-second signed URL subsequently expired with 400. |
| Pending account deletion | Actual Data API and Storage reads denied; premature successful finalization rejected. |
| Deletion failure/retry | Real job RPCs and `processDeletionJob`: injected Storage failure preserved all five files and Auth; injected Auth failure followed actual file removal and retained Auth; third attempt removed Auth and finalized `done`. |
| Deletion scope | All five test paths failed subsequent service downloads; other three accounts and the original owner's file hash were unchanged. |
| Chat Realtime | Sender and member received the inserted message; nonmember did not. After membership removal, the removed user received no new event and could no longer query history. Read-receipt RPC passed. |

Deletion used one additional synthetic account, a test post/message, and files in avatars, covers, post-media (post and story-named files) and chat-files. The failure responses were injected at SDK calls; these were not real Supabase outages. Actual successful file removal and Auth deletion used the hosted APIs. The scheduled worker/monitoring was not enabled.

The first Realtime run did not observe member delivery within 15 seconds. Two subsequent runs passed; the final run explicitly waited for successful PostgreSQL subscription status before inserting messages. Its negative observation window was 2.5 seconds after a positive-control delivery. This is not a reconnect/offline recovery or MFA-over-Realtime test.

### Cache boundary and remaining gates

Immediately after changing the staging bucket to private, a previously warmed public URL still returned **200**. A later check returned **400**, including after deletion/restoration of the fixture. This is evidence of delayed revocation; changing a bucket flag alone does not prove immediate CDN invalidation. Previously downloaded bytes cannot be recalled.

Before production activation: complete the managed-project restore drill and offsite recovery procedure; MFA over Realtime; the full hosted circle/private-profile/follower/expired-Glow audience matrix; video Range and old Next image-cache checks; explicit CDN transition handling; long-open/offline browser flows; worker monitoring and the pilot. Physical iPhone/PWA checks remain manual. Production flags stay at `NEXT_PUBLIC_PRIVATE_POST_MEDIA=0` and `ACCOUNT_DELETION_JOBS_ENABLED=0`.

Sanitized counts/statuses and local harness hashes are recorded in [staging-2026-11-22.json](./validation/staging-2026-11-22.json). Private dumps, passwords, tokens, fixture credentials and full API keys are excluded.

Supabase's [backup/restore guide](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore) covers direct or session-pooler connections and the separate handling of managed schemas. [Database backups](https://supabase.com/docs/guides/platform/backups) do not include actual Storage file bytes.

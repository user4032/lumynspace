# Hosted validation environment

On 21 November 2026 the owner created **Lumyn staging**, project `wzlwxqacoqjzxmkholpu`, in the existing Free organization, Europe / Ireland. The dashboard reported Healthy. This is a separate project; its default branch label `main — PRODUCTION` belongs to that separate project and does not make it the live Lumyn database. Live Lumyn continues to use `vzsybzyqxoevasljkwne`.

The owner supplied the database password in the ignored local configuration. A verified TLS preflight confirmed the new database was empty. All 39 source migrations are now applied, with 43 public tables, RLS enabled on all of them and a security-invoker feed view. Re-running the bootstrap applies zero existing migrations. Native backup/restore, Storage/Auth/Realtime HTTP checks and deletion failure tests remain pending. Production private-media and deletion flags must stay disabled until the rollout gates in [hardening-rollout.md](./hardening-rollout.md) pass.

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

Next steps: create only disposable validation users; back up native database contents and Storage bytes separately; restore into isolation and test login/private attachment; run cross-account MFA, audience, Realtime and deletion failure/retry checks. Record observed results rather than marking fixtures as hosted validation. The existing private API key was not retrieved or stored after automatic approval review rejected that read; the database password and publishable key remain available for safer checks.

Supabase's [backup/restore guide](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore) covers direct or session-pooler connections and the separate handling of managed schemas. [Database backups](https://supabase.com/docs/guides/platform/backups) do not include actual Storage file bytes.

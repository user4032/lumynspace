# Hosted validation environment

On 21 November 2026 the owner created **Lumyn staging**, project `wzlwxqacoqjzxmkholpu`, in the existing Free organization, Europe / Ireland. The dashboard reported Healthy. This is a separate project; its default branch label `main — PRODUCTION` belongs to that separate project and does not make it the live Lumyn database. Live Lumyn continues to use `vzsybzyqxoevasljkwne`.

The new environment has not yet been initialized with the application schema. Native backup/restore, Storage/Auth/Realtime HTTP checks and deletion failure tests remain pending. Production private-media and deletion flags must stay disabled until the rollout gates in [hardening-rollout.md](./hardening-rollout.md) pass.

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

The preflight is read-only. It pins the separate project, database host, session-pooler port and username before making a connection. TLS certificate verification is mandatory. Its output is limited to counts, server version, database name and safe error codes. No SQL mutation, Auth session creation, Storage upload or destructive test is performed by it. `tests/staging-config.test.mjs` verifies refusal of production, mixed destinations and absent credentials without connecting to any service.

Next steps after a successful preflight: verify the environment is empty; apply the versioned schema there; create only disposable validation users; back up native database contents and Storage bytes separately; restore into isolation and test login/private attachment; run cross-account MFA, audience, Realtime and deletion failure/retry checks. Record observed results rather than marking fixtures as hosted validation.

Supabase's [backup/restore guide](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore) covers direct or session-pooler connections and the separate handling of managed schemas. [Database backups](https://supabase.com/docs/guides/platform/backups) do not include actual Storage file bytes.

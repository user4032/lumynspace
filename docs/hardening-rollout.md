# Lumyn rollout, 4 November 2026

The application and SQL are separate releases. Never report local fixture tests as a production access-control audit.

## What has been checked locally

- Runtime dependency audit after upgrading Next.js to 16.4.4: zero reported vulnerabilities.
- TypeScript, article formatting and an isolated PostgreSQL permission matrix.
- The permission matrix uses the application's actual `can_view_post` function for public/close-friends/circle/private/blocked/expired scenarios. It also tests MFA, older broad Storage policies, deletion leases/retries and bulk-write quotas.
- This fixture database is not a separate hosted Supabase project. It does not reproduce Supabase Auth, Storage HTTP, Realtime or CDN behavior.

## Before schema changes

1. Create a separate Supabase project/branch and apply the existing schema there. Configure staging exclusively for that project's Auth, Database, Storage and Realtime. Do not use production data for destructive tests.
2. Verify a native database backup can be restored into an isolated project, including Auth users and grants. Back up Storage bytes separately; database metadata alone does not contain them. Record restore time and test login plus one private attachment after restoration.
3. Run `supabase/preflight-hardening.sql` in the intended project's SQL Editor and save the results. Existing custom PostgREST hooks require deliberate composition; the migration refuses to overwrite them.
4. Run the complete `supabase/apply-hardening.sql`. It is one transaction and saves schema recovery metadata, not a full backup. Keep private-media and deletion flags disabled.

## Compatible application release

1. Commit reviewed source. `node scripts/build-release.mjs <output-directory>` creates a source archive and SHA-256 manifest without ignored credentials.
2. Transfer the archive to `/tmp/lumyn-release-<commit>.tar.gz` on Ubuntu and execute `bash scripts/deploy-release.sh <archive> <commit> <sha256>` from the extracted deployment tooling.
3. The script creates a separate candidate directory, copies only runtime environment files, installs dependencies, runs tests/typecheck/audit/build and checks a candidate on loopback port 39073. The active site keeps serving during this work.
4. Promotion preserves the previous directory and checks local/public health, database readiness, demo, login, updates and admin redirects. Failure restores the previous directory. The unrelated PM2 application is never stopped.
5. Keep `NEXT_PUBLIC_PRIVATE_POST_MEDIA=0` and `ACCOUNT_DELETION_JOBS_ENABLED=0` for the first application release. Account deletion is temporarily unavailable until its worker and recovery procedure are verified.

Open-tab compatibility: `deploymentId` uses the release SHA so Next.js detects older client versions. Ubuntu keeps a stable Server Actions key in `/home/ubuntu/.lumyn-server-actions.key` (mode 600), initially bootstrapped from the active build, never from the source archive. The candidate must preserve `saveUpdate` and `deleteUpdate` action IDs. Do not rotate or print this key during ordinary deployments. The editor saves a local draft before offering a reload for an unavailable action and refuses its automatic reload when device storage fails.

## Verify the real service boundary

Use two disposable users and an administrator in staging. Enroll MFA for one user; test both a correct code and a wrong/expired code. Verify that an aal1 token for the enrolled user cannot read/write through the application, Data API or Storage. Verify aal2 and an unenrolled account still work. Repeat directly through Realtime; PostgREST's request hook alone does not govern Realtime.

For media, test owner, authorized/unauthorized close friend, circle member, accepted follower of a private profile, blocked viewer, guest and expired Glow. Test image/video Range requests, old message image links, removal from a circle and logout. Test the actual Storage HTTP endpoint and existing CDN URLs; SQL tests cannot prove cached public bytes have been invalidated.

## Activate private post media

1. Verify `can_access_post_media` and the server-only service-role key configuration without exposing secrets.
2. Build a fresh compatible release with `NEXT_PUBLIC_PRIVATE_POST_MEDIA=1`; this changes client bundles. Do not just toggle PM2's runtime environment. Use an adapted deployment step that retains the same candidate/rollback checks.
3. Verify protected images/videos with signed-in and anonymous callers, then run `select lumyn_private.activate_private_post_media();` in SQL Editor.
4. Verify old public URLs fail and old Next image-cache URLs cannot serve private bytes. Use a fresh build without old image caches. CDN/browser caches and already-downloaded files need separate consideration; do not claim instant revocation solely from changing the bucket flag.
5. Keep a compatible release available for rollback. Do not make the bucket public to work around a broken client.

## Activate account cleanup

Only after backup/restore and staging failure tests: install a once-per-minute worker with `flock` so overlapping runs cannot accumulate, loading `.env` then `.env.production` with Node's `--env-file`. Set `ACCOUNT_DELETION_JOBS_ENABLED=1` in both the server process and worker. Invoke `node scripts/account-deletion-worker.mjs`. Test a disposable account with post/avatar/banner/story files and chat attachments. Inject Storage/Auth failures and verify retry completion, access denial while pending, and no false completion. Monitor nonzero worker exits and exhausted jobs (20 attempts) in `lumyn_private.account_deletion_jobs`; manual remediation is required for exhausted jobs.

## Application rollback

Stop only PM2 `lumyn`, move the failed current directory aside, restore its recorded `lumyn.before-<commit>` directory, and restart `lumyn`. Verify public login/updates and readiness. Restoring application code does not undo database changes or recover deleted data. If schema rollback is required before activation, use the recorded original function definitions/policies/hook with the operator; do not blindly undo security rules or publish a private bucket. After deletion activation, restore from a verified backup when recovery is required.

## Pilot exit criteria

Complete real-browser desktop/mobile flows and a small real-user pilot before marking the whole plan complete: onboarding, correct/failed MFA, private media, create/edit/publish updates, offline retry, navigation/reload draft recovery, cross-account draft isolation, chat after URL expiry, deletion failure/retry and deployment rollback. Record results and unresolved failures in `HARDENING_PLAN.md`.

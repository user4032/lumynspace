# Lumyn: hardening execution

Baseline: branch `codex/hardening-20261103`, snapshot `261b51e`. Existing source changes are preserved. Production is still the previously deployed formatting release.

| Step | Status | Exit criterion |
| --- | --- | --- |
| 1. Baseline, backup, isolated staging | Source snapshot done; fixture DB tested; external restore/staging pending | Versioned source; verified native backup and isolated hosted project |
| 2. Dependency security | Next 16.4.4; runtime audit 0; Linux build pending | Patched runtime; build/regression checks |
| 3. MFA | Server/client fail-closed code and SQL tested locally; live tests pending | Correct-code login preserved; pending MFA denied at service boundary |
| 4. Private media | Audience matrix and compatible proxy ready; flag disabled | Real Storage/CDN and old-link invalidation verified |
| 5. Account deletion | Resumable jobs/worker ready; disabled pending restore/failure tests | All buckets and Auth cleaned; retries and monitoring verified |
| 6. Abuse limits | SQL row/upload quotas tested; post retry deduplication implemented | Live limits; no duplicates on lost-response retry |
| 7. Guest onboarding | Local demo and guest shell implemented | Production and browser desktop/mobile verification |
| 8. Product consistency | Streak card removed; following terminology aligned | Production verification |
| 9. Draft recovery | Device-local account/context drafts implemented | Browser navigation/reload, logout/switch, storage failure tests |
| 10. Network reliability | Request generation and signed-URL refresh implemented/tested | Real browser slow/offline and long-open chat checks |
| 11. Regression and monitoring | 23 tests plus updates SQL scenarios pass; CI/health/logging ready | Linux build, CI execution and operator alerting verified |
| 12. Controlled deployment | Versioned artifact/candidate/rollback tooling ready | Verified production candidate and public checks; pilot pending |

Supabase schema changes require management access. Native Chrome automation could not verify the current URL and stopped; no dashboard changes have been made. SQL will be supplied as reviewable migrations and tested locally before application. A separate Supabase project and real-user pilot require external setup/participation; they must not be reported as completed without verification.

Prepared: `supabase/preflight-hardening.sql`, atomic `supabase/apply-hardening.sql`, and `docs/hardening-rollout.md`. Schema recovery metadata is explicitly not a native DB/Auth/Storage backup.

Validation: TypeScript and full-project lint pass. Windows Turbopack fails while spawning the CSS processing child, both inside and outside the sandbox; this is not yet a successful production build. Linux candidate build will determine deployment readiness.

The user's existing 2FA happy path works according to their manual check. The audit did not demonstrate a live bypass; server/RLS assurance changes address code findings and require end-to-end verification.

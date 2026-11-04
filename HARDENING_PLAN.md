# Lumyn: hardening execution

Baseline: branch `codex/hardening-20261103`, snapshot `261b51e`. Existing source changes are preserved. Production release `55b9c19731154d31ef8bf86bb7e400176724ce0d` passed all 35 tests, full lint, TypeScript, runtime audit (0), Linux build, action continuity gate, candidate and local/public HTTP checks on 4 November 2026. Backup: `/home/ubuntu/lumyn.before-55b9c19731154d31ef8bf86bb7e400176724ce0d`. Deployment tooling/documentation may have later commits; `/api/health` and `release.json` identify the exact deployed application source.

| Step | Status | Exit criterion |
| --- | --- | --- |
| 1. Baseline, backup, isolated staging | Source snapshot done; fixture DB tested; external restore/staging pending | Versioned source; verified native backup and isolated hosted project |
| 2. Dependency security | Next 16.4.4 deployed; runtime audit 0; Linux build passed | Patched runtime; build/regression checks |
| 3. MFA | Server/client fail-closed code and SQL tested locally; live tests pending | Correct-code login preserved; pending MFA denied at service boundary |
| 4. Private media | Audience matrix and compatible proxy ready; flag disabled | Real Storage/CDN and old-link invalidation verified |
| 5. Account deletion | Resumable jobs/worker ready; disabled pending restore/failure tests | All buckets and Auth cleaned; retries and monitoring verified |
| 6. Abuse limits | SQL row/upload quotas tested; post retry deduplication implemented | Live limits; no duplicates on lost-response retry |
| 7. Guest onboarding | Demo and guest shell deployed; HTTP checks passed | Real-browser desktop/mobile verification pending |
| 8. Product consistency | Streak card removed; following terminology aligned and deployed | Browser verification pending |
| 9. Draft recovery | Device-local account/context drafts implemented | Browser navigation/reload, logout/switch, storage failure tests |
| 10. Network reliability | Request generation and signed-URL refresh implemented/tested | Real browser slow/offline and long-open chat checks |
| 11. Regression and monitoring | 29 tests plus updates SQL scenarios; CI/health/logging implemented | CI execution and operator alerting pending |
| 12. Controlled deployment | Versioned artifact, candidate, production/public checks and preserved app backup verified | Rollback drill, DB restore and pilot pending |

Supabase schema changes require management access. Native Chrome automation could not verify the current URL and stopped; no dashboard changes have been made. SQL will be supplied as reviewable migrations and tested locally before application. A separate Supabase project and real-user pilot require external setup/participation; they must not be reported as completed without verification.

The user supplied the verified dashboard address: `https://supabase.com/dashboard/project/vzsybzyqxoevasljkwne`. A later read-only Chrome inventory attempt failed before initialization with `failed to write kernel assets` / missing path, including after a kernel reset. No UI input or SQL execution occurred. The DB-dependent flags remain disabled; account deletion is temporarily unavailable. Management access, hosted staging/restore and real-browser checks remain outstanding.

Prepared: `supabase/preflight-hardening.sql`, atomic `supabase/apply-hardening.sql`, and `docs/hardening-rollout.md`. Schema recovery metadata is explicitly not a native DB/Auth/Storage backup.

Validation: TypeScript and full-project lint pass. The clean Linux candidate built successfully; application liveness, DB readiness, demo, login, updates, MFA page, admin redirects and invalid media paths passed on loopback and public HTTPS. Windows Turbopack still fails while spawning the CSS processing child, both inside and outside the sandbox; local Windows production builds remain unresolved.

The user's existing 2FA happy path works according to their manual check. The audit did not demonstrate a live bypass; server/RLS assurance changes address code findings and require end-to-end verification.

4 November incident follow-up: `for_you_feed` returned HTTP 405 after the request guard tried to increment a write counter in PostgREST's READ ONLY transaction for a STABLE RPC invoked with POST. Reproduced SQLSTATE 25006 in the isolated test. The guard now checks transaction access mode before updating counters; MFA/account checks still run for read-only calls. `supabase/fix-read-only-rpc.sql` was tested and the user reported `Success` applying it, then confirmed that posts appeared again. Full production schema state has not been inspected through management access.

React #418 also had a concrete HTML cause: StoryEntry nested its add button inside the avatar button. The controls are now siblings, with an SSR-to-DOM hydration regression and independent click-action checks. All 26 tests pass and the application fix was deployed as `c807677` with successful candidate and public HTTP verification. This is a DOM regression test, not a claim that every authenticated flow was manually exercised in Chrome.

Article save incident: production logs received save action ID `70e86447b9213fc4fe38afec1a34cd9724523a7237` from the previous release while the active build had a different ID. The user confirmed Ctrl+F5, draft recovery and saving succeeded. Preventative release `9047e76` deployed successfully: release-specific `deploymentId`, stable private build key bootstrapped from the active build, a pre-promotion action continuity gate, and editor recovery UI for unavailable actions. Candidate and public checks passed; article action identities remained unchanged. This was an old-tab deployment mismatch, not a database article conflict.

Requested clips/footer follow-up deployed as `ed328d5`: shared mute/volume state and one volume control for the entire clips feed; light counts below their icons; borderless clip avatars; all city footer credits replaced by `OZHKHVSKI`, including the app rail credit. A DOM interaction test verifies that sound/volume persist when advancing to another video, muted backgrounds stay silent, and offscreen/unmounted media pause. All 29 tests and the Linux deployment checks passed. Audio preferences persist between clips while this feed is open; this does not claim automatic sound activation after a fresh page load.

Information pages follow-up deployed as `ed893d1`: `/about`, `/guidelines`, `/terms`, `/privacy` and `/contact` share a left-aligned return-to-app button, shown for signed-in non-anonymous sessions and updated on auth changes. All five public guest responses returned 200 without the button.

Main navigation follow-up deployed as `d3c6b2`: a fixed left desktop menu can fully slide out of view using the header toggle, with a device-local visibility preference. Mobile uses a Radix modal drawer, with Escape, close-button and link dismissal, focus restoration, and resize cleanup. Collapsed desktop content reclaims the space; medium desktop widths hide the right rail while the menu is expanded. A component interaction regression covers preference restoration, inert hidden navigation, modal dismissal, focus, scroll unlock and switching to desktop width. All 30 tests and deployment checks passed; this is not a claim of authenticated visual QA in Chrome.

Calm builders follow-up deployed as `55b9c19`: genuine private notification preferences, quiet hours, opt-in weekly summaries, explicit feed pagination, remembered Following/default tab, focus mode, manual video playback, project pages and consent-based authors, transactional updates and feedback questions, thread mute and own report statuses. User applied the tested additive SQL bundle and reported `Success`; read-only production schema checks confirmed tables/RPCs and an existing digest schedule. See `docs/calm-builders-rollout.md` for behavior and validation. All 35 tests, Linux build and release checks passed. A fresh Windows Computer Use attempt stopped before input because the browser URL could not be confidently determined; authenticated visual QA remains unverified.

# Chat gestures, media cache and devices

Desktop sidebar control is now a transparent arrow/line with no pill, frame or fill. The existing persistent sidebar state and custom tooltip are preserved.

Touch messages support a 450 ms hold for the existing reaction/reply/copy/edit/delete actions. Own-message and group-owner permissions remain enforced by the server. A horizontal left swipe of at least 48 px selects a reply; vertical scrolling, cancellation and embedded media controls do not trigger it. Keyboard Context Menu/Shift+F10 opens the same dialog. The mobile message grid has zero-minimum tracks so long reply previews cannot widen the viewport. No placeholder forwarding, pinning or AI actions were added.

## Managed media cache

`/settings/storage` lists actual Cache Storage entries by photos, videos, audio and files. Users can clear individual selections, a category or all managed copies without deleting server originals. The module service worker caches readable full 200 responses only, rejects HTML/JavaScript, bounds streamed bodies to 64 MiB, limits total managed storage to 256 MiB, and expires copies after seven days. Oldest copies are evicted first; browsers may evict storage earlier. Existing push behavior remains in the same worker.

Public media and private chat attachments use separate scopes. Private chat URLs must first be minted through Supabase Storage permissions and explicitly approved for the current window and account. Hash keys use the stable attachment path so a refreshed signed URL can reuse bytes; metadata contains no signed tokens. Authorization expiry is never extended by worker restart or replay. Current account/session checks run every 30 seconds while visible and on focus; the worker stops private reuse after 90 seconds without verification. A worker restarted after idle asks its originating window for the still-valid approval. Logout clears private managed copies, and generation checks prevent in-flight downloads from repopulating a cleared cache.

Video/audio cache fills when playback begins, with one full-file prefetch at a time; partial 206 downloads are not mistaken for complete files. Cached full files support single byte-range requests. File download links fetch a Blob so they can use the same cache. This is a repeat-download optimization, not offline chat history, an offline login, or remote erasure of copies already saved by the user. Browser HTTP cache and downloaded files remain independent. Private support and authenticated post-media APIs are excluded.

## Device sessions

`/settings/devices` reads only the current account's Supabase Auth sessions, with current-device labeling, bounded User-Agent device/browser descriptions, expandable animated icons and individual/all-other logout. Normal logout explicitly uses local scope. Unknown historical browser data is not invented; an active browser updates its own session activity after verification.

Apply both migrations in order: `0037_device_sessions.sql` and `0038_end_auth_sessions.sql` (equivalent `apply-device-sessions.sql`, `apply-end-auth-sessions.sql`). The user reported Success for both. The second migration deletes only the selected owned Auth session, cascading its refresh tokens; it forbids deleting the current session through the remote-revoke function. Restrictive policies on existing public RLS tables and Storage objects plus the request guard block a deleted session's still-unexpired JWT. New RLS tables must also include the active-session restrictive policy. Account deletion exceptions and MFA checks are preserved. Service-role jobs retain their existing access.

Read-only production checks confirmed `my_session_status` and `my_device_sessions` are present and reject anonymous access. No real account sessions were revoked by automation.

Reference: [Supabase sessions](https://supabase.com/docs/guides/auth/sessions), [local sign-out](https://supabase.com/docs/reference/javascript/auth-signout), [Auth session deletion implementation](https://github.com/supabase/auth/blob/master/internal/models/sessions.go).

## Validation

Database tests cover own-only session lists, foreign/current-session rejection, individual/all-other revocation, refresh-token cascade, stale-JWT table/Storage/request-guard denial, MFA and unaffected other accounts. Cache tests cover range responses, stream/total limits, expiry, owner separation, category/item clearing, stable private identities, logout and cancellation of stale writes. The actual message component has regression coverage for implicit pointer-capture transfer, scrolling, held controls, long press and keyboard access.

`scripts/check-chat-storage.mjs` is a manual localhost-only mock check using an isolated headless Chrome profile and an existing Playwright installation. It verifies real touch long press/swipe/scroll, device details, the module worker, actual cache reuse and selected-item cleanup. `scripts/check-layout.mjs` also checks the sidebar and layouts at 390–1920 px. Screenshots were inspected. Real-account revocation and live iOS Safari/Android hardware were not exercised by automation. No production browser is installed and no real user messages or reactions are sent by these tests.

Deployed source: `2c4aaeb3e09310cb1437485af03ee011790ecca6`. All 70 tests, full lint/typecheck, runtime audit (0), Linux build, unchanged article-action identities and candidate/local/public release checks passed. New settings routes require authentication; both worker modules are served with JavaScript MIME types. Artifact SHA256: `8e36caaac656ba0cd20942e0f4cb37ee69577e30e7056aadd5672be67b72ea37`. Backup: `/home/ubuntu/lumyn.before-2c4aaeb3e09310cb1437485af03ee011790ecca6`. Private-post-media and deletion-job flags remain disabled. Disk budget was checked against 2.1 GiB available before release; old backup retention needs review before further releases.

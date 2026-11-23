# Welcome redesign — 2026-11-23

`/welcome` follows the centered product composition of `/download`: a solid headline, subdued neutral atmosphere, pill-shaped actions and one framed feed preview. Tilted cards, gradient text, button glow and numbered section captions were removed. Both themes and the phone layout use the same visual hierarchy.

The preview renders the application's actual `PostCard` component with explicitly labeled demonstration posts. A native inert container prevents fake post links/actions from being activated; synthetic non-UUID IDs prevent view recording. The standalone demo link, Glow example and feed-tuner example remain interactive. The existing account-aware header, body return button, reservation form and invitation-code entry are retained.

Four new presentation blocks describe existing features, as requested by the user: archive import from X, Spotify via Last.fm, publication drafts/scheduling and QR device sign-in. Their links go directly to settings for signed-in users, or through `/login?next=…` for guests. These are descriptions of existing functionality; the import, music integration, database and external-account configuration are not changed.

CSS is scoped to `welcome-*`. Its atmosphere override is limited to `.welcome-page`, preserving the shared about-page appearance. Surface reveals respect reduced motion; the secondary action supports reduced transparency.

Design review used [unslop by Damir Sokolovsky](https://heydamir.design/unslop), CC BY 4.0, with the user's requested glass treatment and established Lumyn palette.

Local checks passed: targeted lint and TypeScript; the existing signed-in/guest public-page test with the real application tooltip provider, including inert preview and integration destinations. Chrome checks cover dark/light desktop, dark phone and 320px width: actual stylesheet loading, no document overflow or runtime page errors, the existing Glow example's keyboard toggle and permanent state, and reservation-anchor navigation. No real reservation or external-account connection was created.

Source: `8520ed74b8d66758ecc040629a5a595de3b636d8`.

Archive SHA-256: `af5911f229eb62460f58726dad752c65a08b590fd302b34e50b64bff310509c9`.

Published at [lumyn.space/welcome](https://lumyn.space/welcome). All 118 Linux tests, updates database tests, lint, typecheck, production dependency audit (0), optimized build, action continuity and candidate/local/public release verification passed. The post-release check confirmed all three PM2 apps online, the existing installer bytes, unchanged rollout flags and a healthy publication worker.

Rollback: `/home/ubuntu/lumyn.before-8520ed74b8d66758ecc040629a5a595de3b636d8`.

Actual screenshots were captured from the published page with reduced motion for a settled layout. Public Chrome checks passed in both desktop themes and on the phone, including 320px overflow, the inert real-card preview, four feature links, keyboard interaction with the Glow example and the reservation anchor. Results: [verification.json](screenshots/welcome-20261123/verification.json).

- [Desktop](screenshots/welcome-20261123/desktop.png) · [full page](screenshots/welcome-20261123/desktop-full.png)
- [Feature section](screenshots/welcome-20261123/desktop-features.png)
- [Phone](screenshots/welcome-20261123/mobile.png) · [full page](screenshots/welcome-20261123/mobile-full.png)
- [Light theme](screenshots/welcome-20261123/desktop-light.png) · [full page](screenshots/welcome-20261123/desktop-light-full.png)

The user's untracked `test.html` was preserved and excluded from clean-worktree release packaging.

# Welcome stories and navigation — 2026-11-23

The quiet four-card feature grid is replaced with four large alternating feature sections: X archive import, Spotify through Last.fm, drafts/scheduling and QR device approval. Each pairs concrete instructions and a real destination with a product example. The X example switches from an archive excerpt to the application's actual inert `PostCard`; the music example uses the existing `NowPlaying` widget. The timeline is an explicitly labeled example. The device demo has local approve/reject/reset state and never creates a request or signs in.

Five hero jump links make features and comparisons discoverable before scrolling. The comparison switch explains Lumyn's own feed modes and post formats, using existing Glow constants/behavior rather than unsupported competitor claims. The existing Glow and tuner demos remain interactive inside the comparison area. Native FAQ disclosures cover invitations, post lifetime, Spotify setup and import limits. All four sections describe existing functionality; no import, external integration or database changes are introduced.

The compact language trigger now shows a globe, short locale code and chevron on desktop; it keeps the globe-sized control on narrow screens. A glass radio-item dropdown exposes the active locale accessibly and retains the existing cookie/router locale flow. The settings list variant is unchanged.

The existing desktop Lumyn menu opens on fine mouse hover after 120ms and allows a 220ms crossing grace before closing. Click and keyboard controls remain available. Hover opening/closing does not steal focus; keyboard Escape restores focus. Touch does not trigger hover opening. Timers are canceled on direct interactions/unmount. The existing menu contents and phone drawer are retained.

Local checks passed: targeted lint, TypeScript, public-pages/public-ui tests, and actual Chrome checks for dark/light desktop and dark phone. Checks cover section/navigation presence, import illustration switching, both comparison modes, Glow permanence, local device approve/reject/reset, FAQ, locale persistence across reload and 320px overflow. Separate real-browser menu checks passed mouse opening, pointer transfer, mouse closing, no focus stealing, keyboard Escape/focus restoration and ignoring touch hover. The menu was exercised locally in mock mode, without a production account.

Component screenshots hide only the sticky public header during the element crop so it does not cover tall phone sections; full-page screenshots retain the normal header.

Source: `aaaf201418fb002f1f60b64cfbcede3050cfce7e`.

Archive SHA-256: `a040bc0bc28da9d36dc3e99c3d47426ef4336f6ff4edfa8d21f913cd4b34ecc7`.

Published at [lumyn.space/welcome](https://lumyn.space/welcome). All 118 Linux tests, updates database tests, lint, typecheck, production dependency audit (0), optimized build, action continuity and candidate/local/public release verification passed. All three PM2 apps are online; the publication worker is healthy; rollout flags and the existing installer byte check passed.

Rollback: `/home/ubuntu/lumyn.before-aaaf201418fb002f1f60b64cfbcede3050cfce7e`.

Final screenshots and interaction checks were captured directly from the published welcome in both desktop themes and on the phone. [Public results](screenshots/welcome-stories-20261123/verification.json) cover import illustration switching, comparisons/Glow permanence, demo approval/rejection, native FAQ, locale persistence after reload and 320px overflow. [Local menu results](screenshots/welcome-stories-20261123/menu-verification.json) separately record actual mouse/keyboard/touch-hover checks.

- [Full desktop page](screenshots/welcome-stories-20261123/desktop-full.png)
- [X section](screenshots/welcome-stories-20261123/desktop-welcome-x.png) · [music section](screenshots/welcome-stories-20261123/desktop-welcome-music.png)
- [Comparisons](screenshots/welcome-stories-20261123/desktop-welcome-compare.png) · [language menu](screenshots/welcome-stories-20261123/desktop-language.png)
- [Full phone page](screenshots/welcome-stories-20261123/mobile-full.png) · [phone comparison](screenshots/welcome-stories-20261123/mobile-welcome-compare.png)

The user's untracked `test.html` was preserved and excluded from clean-worktree packaging.

# Windows download page — 2026-11-23

The `/download` page takes its centered hero, pill-shaped actions and generous product framing from [Mira](https://mira.tg/), adapted to Lumyn's existing neutral palette. It retains the actual Windows interface screenshots with explicitly labeled demonstration data, automatic light/dark variants, the versioned installer endpoint, runtime requirements, publisher-signature notice, checksum disclosure and support link.

The page has a larger product preview with a translucent rim, a quieter feature section and a grouped installation section. CSS is scoped to `download-*` classes. Existing reveal motion respects reduced motion; the secondary action also supports reduced transparency. No dependencies, database changes or installer rebuild are involved.

Design review used [unslop by Damir Sokolovsky](https://heydamir.design/unslop), CC BY 4.0. The user's explicit glass reference takes precedence over the skill's general preference for plain surfaces.

Local checks passed: targeted ESLint, Next route generation and TypeScript; actual Chrome rendering at 1440px in both themes and 390/320px without horizontal overflow or page errors; installer/support links and checksum disclosure. The standard server release gate also runs the existing full suite.

Source: `536856715642609eef368023b118ad3f6ca3ce76`.

Archive SHA-256: `6d63ac8d7b9c1a021c961e280cccfe8d3457afd6ef2eb96100bf3eb0ba4c63fd`.

Windows installer remains 0.1.6, SHA-256 `f01bcc7300c1e4f68af68e410f3dc33defa1486bccbcfb0c77dcc42f76eb3e8c`.

Published at [lumyn.space/download](https://lumyn.space/download). All 118 Linux tests, updates database tests, lint, typecheck, production dependency audit (0), optimized build, action continuity and candidate/local/public release verification passed. The post-release check confirmed all three PM2 applications online, unchanged media/deletion flags, the installer bytes and a healthy publication worker.

Rollback directory: `/home/ubuntu/lumyn.before-536856715642609eef368023b118ad3f6ca3ce76`.

Screenshots below were captured directly from the published page, using reduced motion to capture the settled layout. Live browser assertions passed for dark desktop, dark phone and light desktop: HTTP 200, no page errors or document overflow, correct theme image, installer/support links and checksum disclosure. Details are in [verification.json](screenshots/download-20261123/verification.json).

- [Desktop](screenshots/download-20261123/desktop.png) · [full page](screenshots/download-20261123/desktop-full.png)
- [Phone](screenshots/download-20261123/mobile.png) · [full page](screenshots/download-20261123/mobile-full.png)
- [Light desktop](screenshots/download-20261123/desktop-light.png) · [full page](screenshots/download-20261123/desktop-light-full.png)

The user's untracked `test.html` was preserved and excluded from packaging. Release packaging used a clean detached worktree.

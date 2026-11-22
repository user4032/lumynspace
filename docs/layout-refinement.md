# Sidebar, feed and chat layout

## Profile atmosphere and restrained motion, 22 November 2026

Direction: Lumyn is a calm space for publishing and conversation. Its character stays quiet, personal and direct; black surfaces frame the content. Color belongs to a user's profile, with a soft edge outside its header. The existing Lumyn star remains the signature. This polish uses the unslop workflow by Damir Sokolovsky (https://heydamir.design/unslop), CC BY 4.0; the explicitly requested profile gradients and motion are retained.

Audit: the profile palette ended at a rectangular section; the abstract banner did not reflect both selected colors; welcome's ambient layer was clipped below its opaque header; grey card outlines competed with content; route changes and streamed cards had little transition feedback. The supplied Discord and VK HTML was inspected only as a visual reference. No scripts, external styles or assets from those dumps were imported.

The existing palette JSON now accepts an optional validated angle from 0 to 360 degrees. Older two-color values keep their 160-degree direction. The local color dialog previews the angle, includes keyboard-accessible range and direction presets, and writes only on Apply. Changing color presets retains the angle. Profile headers use both colors, rounded edges and a static, masked ambient extension beyond the header; uploaded cover images remain supported. The fade applies to artwork, keeping header controls fully visible. The settings preview follows the actual header treatment, and the same angle is included in existing profile-card styles. No migration is needed.

Settings, project and update surfaces use background steps, spacing and quieter hairlines; destructive settings retain their warning border. Pages fade in for 180ms and visible opt-in cards/installation sections settle by 8px over 280ms. Each card reveals once per route activation, including streamed content. The hook observes only added subtrees, leaves content visible without JavaScript, cleans up observers/animations and honors reduced motion, including preference changes. It does not remount route content or animate the message thread, clip player, composer or historical message list. Existing chat panel/selection transitions remain, with a small composer focus treatment.

Focused staging checks passed at 1440px and 390px: live direction preview and keyboard input, cancellation without writes, angle persistence across palette presets, profile fade geometry, both page themes without horizontal overflow, visible profile controls, uninterrupted welcome gradient with a readable scrolled header, download reveal and reduced-motion opt-out. Synthetic profile widgets/accent were restored. Pure tests cover legacy palettes, finite/bounded angles and rejected CSS injection; no repeated local full suite was run. Two visual review rounds were used.

The first Linux gate stopped before publication. It exposed a missing feature guard for matchMedia in environments without animation APIs, now a no-op, and a pre-existing quota-test race when separate inserts straddled a wall-clock minute. The quota assertions now run in one isolated database transaction (stable PostgreSQL now()), with savepoints for both expected rejections. Production quota logic is unchanged. Targeted content-shell and database checks pass; the complete release gate is rerun for the corrected source.

Published source: `11245dd219f5c95d493342a702f679d88ec11107`. The corrected gate passed all 106 Linux tests, updates SQL checks, lint, typecheck, runtime audit (0 vulnerabilities), optimized build, article-action continuity, schema probes and candidate/local/public exact-release verification. Post-release checks confirmed all three PM2 apps online, unchanged installer bytes, private-media/deletion flags still 0 and the publication worker without failures. Archive SHA-256: `0f22de1a14773ac4c978a5194a9e91feaecc2c0f31cdaf9cab3ad8578a643400`; rollback: `/home/ubuntu/lumyn.before-11245dd219f5c95d493342a702f679d88ec11107`. The initial failed candidate was never made live.

## Custom profile palettes, 22 November 2026

Settings → Style includes six two-color palettes, a custom color editor, HEX inputs, live preview and a switch back to the default profile surface. Presets also choose a matching button accent; custom background colors can be adjusted independently. The chosen gradient appears in the profile header, direct-message profile panel and profile link cards. Theme styling stays scoped to the profile surface, keeps the existing Lumyn identity and leaves the app theme and feed surfaces separate. Colors are mixed into a dark base so even light input colors retain readable text. Accent foregrounds now choose the higher-contrast black/white option.

The custom editor replaces native OS color inputs for both profile palettes and the standalone accent. Primary, secondary and accent colors share an HSV saturation/value plane, hue strip, validated HEX input and keyboard controls. It includes an isolated profile preview, background-color swap, Apply and Cancel. HSV state preserves hue while editing grey colors; typing does not remount the input. Pointer capture supports mouse/touch; movement is coalesced with requestAnimationFrame and cached geometry. Only the small dialog updates while dragging, with no viewer-store or server writes. Apply sends the final colors to the existing serialized autosave once; Cancel discards the draft. Styles use namespaced global selectors because the project's Tailwind Turbopack wildcard transform strips CSS-module exports.

Staging checks confirmed a visible 184px color plane, real mouse and touch movement, keyboard controls, invalid/valid HEX handling, swap, mobile bounds, zero writes during dragging, unchanged data after cancellation and exactly one request per application. Synthetic settings were restored. Pure tests cover 4096 RGB round trips, neutral colors, hue boundaries and invalid HEX.

Custom-editor release: `5566001e9de300c7e7ab1c7f5e0c365beffc955c`. All 105 Linux tests, updates SQL checks, lint/types, zero runtime vulnerabilities, optimized build, action continuity, schema probes and candidate/local/public verification passed. Public CSS contains the namespaced color plane and hue styles. Post-release verification confirmed all three PM2 apps online, unchanged installer bytes, flags still 0 and the publication worker running without failures. Archive SHA-256: `5c158558f699e1685e42def0e117f7a0d96c37df5f6e422b22383bbd7a1d9e2d`; rollback: `/home/ubuntu/lumyn.before-5566001e9de300c7e7ab1c7f5e0c365beffc955c`.

The two validated HEX values live in the existing public `profiles.widgets.profile_theme` object; no new database objects, grants or SQL application are needed. Renderer and server sanitize the values, and disabling removes the object. Widget writes merge with the latest row using an `updated_at` comparison and bounded retries, preserving unrelated Top Four/music/other widget values. Style autosaves serialize pending changes, retain newer choices during an in-flight request, flush on navigation and verify the expected account before writing.

Staging verified persistence/reload, valid and invalid custom colors, last-choice behavior with delayed requests, visibility from another account, mobile width, chat profile display, and resetting without dropping other widgets. Synthetic profile values and conversations were restored/deleted. Pure checks cover malformed/CSS-injection input and foreground contrast. The matching download-page refinement is described in `windows-download-login.md`.

Published source: `efb499d8a094803eccf924f59b7dcc5d49da514c`. All 103 Linux tests, updates SQL checks, lint, types, zero runtime vulnerabilities, optimized build, article-action continuity, schema probes and candidate/local/public exact-release verification passed. The public download page returns the new layout and unchanged versioned installer link. Post-release verification confirmed all three PM2 apps online, unchanged installer bytes, private-media/deletion flags still 0 and the publication worker running without failures. No migration or additional paid service was required. Archive SHA-256: `7e6bc59979f2656914b35a4290d61587e3125e91412bc363db2d398321f14062`; rollback: `/home/ubuntu/lumyn.before-efb499d8a094803eccf924f59b7dcc5d49da514c`.

## Earlier layout changes

The desktop sidebar trigger now lives at the viewport's left edge, centered vertically. Its two SVG segments form a right arrow while closed and align into a vertical line when open. The control follows the sidebar edge during the shared 300 ms transition, remains keyboard accessible and uses the existing custom tooltip. Existing cookie/local-storage persistence, inert/ARIA handling and rapid-toggle protection are preserved. Desktop navigation starts at 1024 px; smaller screens retain a modal drawer with focus restoration and scroll unlocking.

Normal content uses equal outer grid columns around a central column of at most 680 px. At desktop widths the outer columns reserve at least 248 px so the fixed 224 px sidebar and edge control cannot cover the feed. Opening/closing navigation or hiding recommendations in focus mode does not alter the feed's viewport center or width. Recommendations occupy the right outer column from 1280 px upward. Their Now in Lumyn and Communities headings have no decorative icons; the topics icon remains.

Wide routes (messages/settings/notifications) keep their own available-workspace layout and hide the rail based on the active pathname. The global sidebar-dependent padding wrapper was removed so it cannot shift the normal feed. Guest content remains centered without reserving navigation space.

Legal/information page headers span the viewport with a 16/24 px horizontal inset. Logo and authenticated Return to App button are grouped at the left, while theme/account controls sit at the right. Welcome also places Return to App beside the logo. Signed-in-only return/menu behavior is unchanged.

Chat history, composer, reply preview and pending-attachment row no longer have the inner 672 px cap. They fill the selected thread's content area; individual message bubble widths remain bounded for readability.

## Validation

The existing sidebar regression now checks the edge control outside the header, its position and arrow/line states as well as hydration, persisted hidden state, rapid toggles, keyboard/mobile dismissal and resize focus restoration. Active-route rail and signed public-page tests passed locally. TypeScript and targeted lint passed.

`scripts/check-layout.mjs` exercises a local mock instance in an isolated headless Chromium profile. It deliberately accepts only localhost/127.0.0.1 and blocks external browser requests. It requires a separately installed Playwright library; optional `LUMYN_PLAYWRIGHT_MODULE` and `LUMYN_CHROME_PATH` select an existing installation. It is a manual browser check, not an additional production dependency or part of npm test. Results/screenshots go to `node_modules/.lumyn-layout-results` by default.

The local browser run verified:

| Viewport width | Feed width | Result |
| --- | --- | --- |
| 1920 px | 680 px | Center and width unchanged by sidebar |
| 1440 px | 680 px | Center and width unchanged by sidebar |
| 1280 px | 680 px | Center and width unchanged by sidebar |
| 1024 px | 528 px | Center preserved; sidebar does not cover content |
| 768 px | 680 px | Centered tablet feed and modal drawer |
| 390 px | 390 px | Full-width mobile feed and modal drawer |

It also verified no horizontal overflow, stable focus-mode geometry, full viewport headers on all five legal/contact pages, full-width chat history/composer, drawer Escape dismissal and scroll unlocking, and no uncaught browser errors. Screenshots of open/closed navigation, chat, About, tablet and mobile were inspected. Nonfatal theme/reduced-motion hydration attribute warnings were observed in the development mock preview; theme/animation components were not modified or baseline-compared in this change. Signed-in account behavior is covered by component tests; a live authenticated visual session was not used.

Windows Computer Use could not initialize (`failed to write kernel assets`). Automatic approval review rejected installing Playwright/Chromium on the production server because only 4.2 GiB was free. No production browser was installed. The successful alternative used only the Playwright JS package on local drive E and the already installed local Chrome, in headless mode with a fresh disposable profile. Production dependencies and the user's browser profile were untouched. The normal release budget was checked separately: current dependencies plus build use approximately 1.0 GiB, with approximately 4.2 GiB free before deployment.

References for the test library: [Playwright Library](https://playwright.dev/docs/library), [Browser installation](https://playwright.dev/docs/browsers).

Deployed source: `387aed36bcb29672a472c2fbdb30a78ff496de8c`. All 61 tests, full lint/typecheck, production audit (0), Linux build, action continuity and candidate/local/public HTTP release checks passed. Artifact SHA256: `d9d4f8f07f487c330a291b827ee5945bebe283ac86395be24461da1e37703dce`. Backup: `/home/ubuntu/lumyn.before-387aed36bcb29672a472c2fbdb30a78ff496de8c`. No database migration or feature-flag changes.

Expanded-handle correction deployed as `0676d7447d464ad7541857290491b9c8d9045d55`: the shared ghost variant also applies expanded-state background/text utilities. Explicit transparent expanded/hover states now leave just the line at the sidebar border, with the same default color as the collapsed arrow. The browser check verifies actual computed styles, including equivalent fully transparent Tailwind shadow layers, at 1024/1280/1440/1920 px. All existing layout checks and screenshots passed, as did all 70 server tests and normal release gates. Artifact SHA256: `821e0c791c5f9bc6b6a82b95c3ed67838c9c64eceb14f7bd77a6739682396ebd`. Backup: `/home/ubuntu/lumyn.before-0676d7447d464ad7541857290491b9c8d9045d55`. The release used opt-in hard-linked dependencies after exact package-manifest comparisons because of limited server space; no dependency installation or historical-backup deletion was needed. Shared dependency trees must not be modified in place.

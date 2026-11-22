# Drafts, history navigation and message selection

Each conversation keeps its own device-local draft: text, reply target and chosen files. Direct-message drafts use the peer identity so starting a new conversation does not discard the next draft when its route becomes a conversation UUID. The conversation list previews unsent text or attachments. Drafts expire after 30 days; file storage is limited to 100 MiB per account. Text and reply metadata use localStorage, while file bytes use IndexedDB. Blocked or unavailable storage produces a warning instead of claiming that attachments were saved. Logout removes only that account's draft blobs and blocks late writes from restoring them. Drafts do not sync between devices.

Opening a conversation locates the first unread message, including when it is outside the latest 200 messages. The initial window begins there and provides older/newer keyset pagination in pages of 50. Loading another page preserves a visible row's position. The unread divider, jump control and bottom button help return to unread or latest messages. Read markers still advance only for visible incoming messages in an active, focused chat. An unloaded newer tail is counted without marking it read or appending messages across its gap. The active conversation's sidebar badge receives the same reconciled count.

The message menu can start selection or forward an individual message. Selection supports up to 20 confirmed messages with forwarding, Save and Delete actions. It preserves the composer's draft. Direct messages allow deleting only the sender's own messages; group owners retain their existing moderation rights. A destructive confirmation precedes deletion. Partial failures retain only the unsuccessful selection for retry.

Forwarding creates independent copies in an existing conversation, Saved, or a new direct conversation. It preserves source order and copies private attachments into the recipient conversation's Storage prefix using the authenticated user's permissions. It does not include a source attribution or a private reply reference. Persistent per-message request identities prevent duplicate copies after a lost acknowledgement, partial retry or reload. Saved copies retain their existing deterministic identity. Forwarding and batch Save require a connection; ordinary outgoing messages continue to use the durable offline outbox.

No new SQL migration, dependency or Windows installer rebuild is required.

## Validation

- All 93 automated tests and updates SQL scenarios passed locally, followed by typecheck and lint. New tests cover draft isolation/expiration/stale writes, cursor validation and merge ordering, and batch authorization/private copies/partial retries.
- A separate hosted staging run used three synthetic accounts, 520 messages and test-only photos. All 17 checks passed: first unread beyond the latest window, anchor preservation, newer pagination, latest navigation, text/reply/blob recovery after reload, separate drafts, bounded read counts, peer-message delete denial, lost-acknowledgement deduplication, copied file bytes and membership isolation, draft retention during selection, forged target/source/cursor denial, partial Save recovery, phone selection layout, independent copies after deletion, continued typing during send and account-scoped logout cleanup.
- Staging cleanup confirmed zero conversations, three baseline synthetic users and one baseline Storage object. No production private conversation was used for these tests.
- Both chat browser suites passed, including search/pins/Saved/offline retries and dark/light desktop/phone workspace checks. The workspace suite initially timed out during the cold development compilation; a diagnostic confirmed the clips pane loaded normally, and the full warm run passed. Browser checks use isolated Chromium with synthetic data. Headless visibility/focus was controlled explicitly for the staging read scenario. Physical iPhone/PWA behavior remains a manual check.

## Publication

Published source: `66189f5e1ee6d62f3bebfda82191503e05245b36`. The Linux gate passed all 93 tests, updates SQL scenarios, lint, typecheck, runtime dependency audit with zero vulnerabilities, optimized build and unchanged article Server Action continuity. Candidate, local and public checks all verified this exact revision. A separate post-release check confirmed all three services online, unchanged pinned installer bytes and private-media/deletion flags still 0. Only lumyn was restarted.

Archive SHA-256: `c99cce98cd0e2eeaef802b2f3173ec1efe8f3bf5a3965c90b3d01ee49f2ace56`. Rollback directory: `/home/ubuntu/lumyn.before-66189f5e1ee6d62f3bebfda82191503e05245b36`.

## Chat appearance follow-up

Message selection now uses circular controls with a 32px interaction area, an animated fill/check stroke and a visible keyboard focus ring. The native checkbox remains available to assistive technology. The side-panel tab indicator moves between Profile and Clips, and incoming panel content fades with a small directional offset. Reduced-motion preferences disable these transitions. Changing tabs immediately unmounts the outgoing content, so a departing clips feed cannot continue playing during an exit animation.

The panel's close control now always hides the panel and returns focus to Information. Pressing Information again while the profile is open also closes it. Switching to clips requires the Clips tab.

Dark chat surfaces use #0a0a0a for the list/profile and #000 for messages. Vertical panel borders and profile section dividers are removed; remaining chat borders use white at 6% opacity. Profile sections use 24px vertical padding. The composer has a borderless 4% white background, increasing to 6% while focused. Light-theme surfaces retain their existing treatment.

Isolated Chromium checks passed dark/light themes, mobile width, pointer and keyboard selection, round check rendering, tab movement, reduced motion, both close controls and restored focus. Computed-style checks verified the dark surfaces and removed dividers. Typecheck and lint passed. The full existing workspace regression suite passed in both themes and now checks closing from Profile separately from selecting Clips.

Published follow-up: `2a6edf8c2b8ffe45af4e130df5bb60394fc3e9bd`. The Linux gate passed all 93 tests, updates SQL scenarios, lint, typecheck, zero runtime vulnerabilities, optimized build, action continuity and candidate/local/public exact-release checks. Post-release verification confirmed all three services online, unchanged pinned installer bytes and private-media/deletion flags 0. Archive SHA-256: `7481f0039972e2ff36c7f076c29ef9c5ca06efc8d5e8e20e865482bca224aa53`. Rollback directory: `/home/ubuntu/lumyn.before-2a6edf8c2b8ffe45af4e130df5bb60394fc3e9bd`.

## First audit fixes

Onboarding and server validation now share integer birth-year bounds using the current UTC year, including the 2027 transition; the form updates after hydration, focus and minute ticks. Feed labels are For you/Following in all four locales. Mobile tabs have 44px targets and the repeated following explanation is hidden on mobile. Chat panel mode persists per account on this device, including route changes and reloads; blocked storage falls back to memory, and Saved never displays the profile tab.

Local typecheck, lint, year-boundary validation and one targeted Chromium run passed. The browser run covered 2027 age boundaries, mobile labels/target size, panel reload/navigation, Saved and blocked storage. No SQL migration or feature-flag activation is included.

Published as `9a0e75a1d3b823d63872ba365dc9718c63072437`: all 94 Linux tests, updates SQL checks, lint, types, zero runtime vulnerabilities, build, action continuity and exact-release checks passed. Post-release services are online; installer bytes and feature flags are unchanged. Archive SHA-256: `4fd56ed989301e66125152545252dd90f06b1ed303c3d03380b1c0ed5341802a`; rollback: `/home/ubuntu/lumyn.before-9a0e75a1d3b823d63872ba365dc9718c63072437`.

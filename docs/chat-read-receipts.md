# Message bubble status, 22 November 2026

Outgoing private-message bubbles show a compact icon beside the timestamp: queued, sending, not sent, unread or read. Translated accessible labels and existing custom tooltips explain the icon without displaying status text inside the bubble. Failed items retain Retry/Cancel. Incoming messages do not display outgoing delivery claims. Saved and group chats show sending/sent status without inventing a peer read receipt.

Private read receipts use the other member's existing `last_read_at`, hydrated through the authenticated conversation query and updated through the existing member-scoped Realtime publication. Visible online threads reconcile on focus/reconnection and poll every 15 seconds while an outgoing message still awaits a read receipt. Older delayed events cannot move the receipt backwards. Comparisons preserve PostgreSQL microseconds, including when two messages share the same millisecond.

Reading uses the existing cumulative conversation watermark. The client acknowledges only through the newest visible incoming bubble, after a short scroll debounce. Hidden, unfocused, offline and aria-hidden/inert threads do not acknowledge reads. The server derives the reader from verified claims, checks the target message through RLS, scopes it to the specified conversation and excludes the reader's own messages. A conditional update only advances that reader's watermark to the target's database timestamp; later notification rows are not cleared. Existing database permissions and schema remain unchanged.

Testing exposed an existing acknowledgement race: the outbox sometimes rendered a new message with the local response time, later than the persisted message timestamp, so the matching read receipt appeared insufficient. `sendMessage` now returns the actual stored timestamp on both initial insertion and a successful nonce replay. Realtime reconciles that timestamp for an already-rendered message. Request fingerprint comparison excludes only this additional response metadata, preserving duplicate protection.

Validation before publication:

- Status and observer tests cover queue/failure precedence, microsecond and timezone boundaries, late receipts, hidden/unfocused/covered/offline states, offscreen messages, retries and cleanup.
- Server Action regression checks identity derivation, inaccessible targets, conversation/message/reader scoping and bounded monotonic updates.
- Actual thread rendering covers incoming/outgoing states and excludes fictitious readers in Saved.
- A separate hosted staging run with two synthetic accounts passed initial unread, durable offline queue, held request/sending, server acknowledgement, live read receipt, persisted read after refresh, original nonce replay with the server timestamp and one database row, and a real RLS send denial with Retry. Browser visibility/focus events were simulated explicitly because headless Chromium treated its separate tabs as focused. This is not a physical background-tab/PWA test.
- 390px dark/light layouts were captured and visually inspected. The staging conversation was removed afterward; baseline synthetic accounts and data were retained. Production private conversations were not used for testing.

No new SQL migration, dependency or installer rebuild is required. Production privacy/deletion flags remain disabled. Full release checks and the actual published revision are recorded after deployment.

The compact follow-up removes visible status wording while retaining icons, accessible labels and custom hints. The phone composer previously bottom-aligned its 36px textarea beside 44px buttons; the field now centers independently. Mobile text uses 16px to avoid Safari's small-font focus zoom. Isolated Chromium checks verified zero vertical center offset in both themes, single-line input with field-sizing supported/disabled, multiline growth, no horizontal overflow and desktop alignment. Physical Safari/PWA verification remains manual. Existing browser checks use delivery attributes instead of removed status text.

## Publication

Published source: `a5f4122f52b56bcd23b46214a7e9d78d7c32a813`. The gated Linux release passed all 90 tests, updates SQL scenarios, lint, typecheck, runtime dependency audit with zero vulnerabilities, optimized build, unchanged article Server Action continuity and candidate/local/public exact-release verification. A separate post-release check confirmed this revision, the pinned installer bytes, all three services online and private-media/deletion flags still 0. Only lumyn was restarted.

Archive SHA-256: `ef7c817c39528fa228cb57b5b155bf30e512565c107a2eac6ba54ab136b5d1fa`. Rollback directory: `/home/ubuntu/lumyn.before-a5f4122f52b56bcd23b46214a7e9d78d7c32a813`.

The compact follow-up was published as `1fae7f13c4308ce05da6f8dc63f5acdaaa1bb509`. Both updated chat browser suites and the phone/desktop alignment check passed in dark/light themes. The Linux gate again passed all 90 tests, updates SQL scenarios, lint, typecheck, zero runtime vulnerabilities, optimized build, action continuity and candidate/local/public release checks. Post-release verification confirmed all services online, unchanged installer bytes and privacy/deletion flags 0. Archive SHA-256: `b40bdbe830a9202b48233b2a461970cd00a03a17fdc44fb531aac79f042c2f84`. Rollback directory: `/home/ubuntu/lumyn.before-1fae7f13c4308ce05da6f8dc63f5acdaaa1bb509`.

## Follow-up, 27 November 2026

Group chats now use read receipts as well. `listConversations` hydrates a group `peerReadAt` from the other members' `last_read_at` values, but only for outgoing messages that existed while the acknowledging member was in the group and only when their watermark advanced after `joined_at`. A late joiner's join-time default is therefore never a false read receipt. `useChatReceipts` accepts `conversation_members` UPDATE rows from any non-self group member, reconciles the same bounded watermark on focus/reconnect, and applies the same `joined_at` guard. Outgoing bubbles in groups and direct chats show the read icon; Saved still never invents a reader. The database watermark and acknowledgement RPC are unchanged.

Message deletion is live in both the thread and the sidebar. The thread's Realtime DELETE handler removes the bubble and clears local reactions, reply and selection state; the timeline wraps rows in `AnimatePresence` with a short opacity/scale/height collapse that becomes an instant opacity change under reduced motion. The conversation list debounces a single `router.refresh()` for DELETEs and for INSERTs that were not already rendered locally (the open conversation or the viewer's own outbox). Outgoing sends update the sidebar preview through the existing local `OUTBOX_SENT` event, so no server round-trip is needed for the author's own message.

Opening a profile chat resolves `start_direct_conversation` idempotently in `getConversationThread`, so the composer, subscriptions and sidebar share the final UUID before the first send. The `OUTBOX_SENT` handler no longer calls `router.replace`, which removes the visible first-message refresh. A conversation created on open is added to the sidebar list immediately; if the RPC is denied the existing username-slug fallback and outbox-time resolution remain in place.

Focused tests cover group read aggregation, late-joiner/self exclusions, microsecond/timezone boundaries, group read rendering, the refresh suppression predicate and the absence of the first-send route replacement. No SQL migration, dependency change or installer rebuild is required.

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
- Browser checks use isolated Chromium with synthetic data. Headless visibility/focus was controlled explicitly for the staging read scenario. Physical iPhone/PWA behavior remains a manual check.

Publication and exact release evidence are recorded after deployment.

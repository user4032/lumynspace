# Chat tools, 22 November 2026

The first package adds conversation search, shared pins, a private Saved conversation and a durable local sending queue. It retains the existing chat layout, phone gestures and desktop shell.

## Behavior

Search queries the authenticated member's complete conversation history, including messages outside the latest 200 loaded in the thread. Literal text, attachment type and inclusive local calendar dates can be combined. Results paginate in groups of 40 with a created-at/ID cursor. Opening an older result loads its surrounding messages, highlights it and offers a return to the latest history. PostgREST filter inputs are validated and wildcard characters are escaped.

Up to 10 messages can be pinned per conversation. Both participants can manage pins in a direct conversation; only the creator can manage group pins. Pins are visible to current members, and deleting the source removes its pin. The list refreshes periodically while online.

Saved is an idempotently created personal conversation with exactly one allowed member. Users can write notes, send files or copy a message there through its actions. Saving copies readable chat attachments into the personal chat-files prefix; supported legacy inline photos from the same project's post-media bucket are also copied. Copies remain independent of the original. Deterministic message IDs and file paths make repeated saving idempotent. External image links retain their existing link behavior.

## Sending queue

Each submitted intent, its stable request UUID, owner, destination, reply target and actual file/voice Blob bytes are stored in IndexedDB before the composer clears. Limits are 100 pending messages and 100 MiB of pending file bytes per account, with at most 10 attachments and 25 MiB per file. Storage/quota failures keep the original composer draft. A pending or failed transport does not overwrite the next draft.

An account-scoped provider drains the queue while Lumyn is open and online. It persists across navigation, refresh and closing/reopening the app. The browser must be able to reopen Lumyn before delivery resumes; this is not background delivery with the app fully closed, nor a guarantee of a full offline chat history after a cold reload. Clearing browser/site storage removes locally pending intents.

Atomic IndexedDB leases serialize claims across tabs. Delivery preserves pending order per destination; different conversations can advance independently. Leases expire after 30 seconds and renew while processing. Uploads use stable per-intent paths; the existing server nonce/fingerprint guard deduplicates replay after a lost acknowledgement. Realtime or server-loaded rows with the same UUID acknowledge a previously committed message. Server sends and uploads verify the expected account identity. Permanent send failures stay visible for retry/removal; transient failures back off. Repeated upload/transport exceptions eventually require a manual retry.

Pending items have statuses and controls in the thread and in a conversation-list queue dialog, including intents whose new direct conversation is not yet created remotely. Removal offers an eight-second Undo using the same request UUID. Active in-flight intents cannot be removed. Account logout warns about that account's pending items and clears only its queue. Other account queues remain isolated.

## Private media

Authorized signed chat URLs now render without waiting for the optional Service Worker cache. Worker registration/readiness is bounded so an unavailable worker cannot block network photos, logout or session checks indefinitely. One browser-client auth observer invalidates the shared URL cache generation and notifies every mounted media hook. Late requests remain scoped to their account and session.

## Database and validation

Migration `0040_chat_tools.sql` and SQL Editor operator `apply-chat-tools.sql` add nullable `conversations.saved_for`, a personal-chat membership guard, the `get_saved_conversation` RPC, member-readable pins and the guarded `set_message_pin` RPC. Both RPCs enforce MFA, active-account and active-session checks. Authenticated callers cannot directly write pins or update saved_for. The operator additionally checks security-function prerequisites. Apply before the application release; the migration is backward compatible with the previous application. It does not rewrite existing messages or activate privacy/deletion flags.

Validation completed before publication:

- PGlite applies the migration twice and then the operator wrapper; checks personal-chat isolation, repeated creation, pin permissions/limit/idempotence, anonymous access, security guards and deletion/revocation behavior.
- Search unit tests cover literal wildcard escaping, previews, hostile cursors and inclusive date boundaries. Existing signed-URL isolation and real Supabase desktop callback tests pass.
- `check-chat-tools.mjs` passes in isolated Chrome: search/jump, pins, Saved, quota failure retention, durable offline queue, cancel/Undo with stable nonce, account isolation, two-tab claims, reload, next-draft retention and 390px controls.
- `check-chat-workspace.mjs` passes dark/light layouts at 1280/1440/1920px, continuous composer, failures, dock controls, phone layout, media sizing and preservation of reading position.
- Separate hosted staging passed 13 real API/UI checks with synthetic accounts: an old result beyond 200 rows, literal `%`/`_` search, context navigation, personal-chat privacy, shared pin visibility, private attachment copy and byte hashes, legacy inline-photo copy, repeated-save idempotence, denial of saved files to the original peer, durable offline image bytes, reload after a lost real server response, replay producing one database row and wrong-account rejection. The Saved photos were visually inspected. No real production conversations were used as fixtures.

Physical iPhone/PWA gestures were not tested in this package. Full production build/test/audit and exact-release checks are enforced by `scripts/deploy-release.sh`; record their actual outcome after deployment.

After staging validation, the three package-specific synthetic conversations and their six Storage objects were removed through the actual APIs/database. The original three Auth users/profiles, one post and one baseline private Storage object remain intact. Staging now has migration 0040 and 44 public tables; earlier restore evidence predates this additive table.

## Publication

The SQL Editor operator succeeded on the production project after its prerequisite query confirmed all four existing security functions and that saved_for was not yet present. Application source `de921a3ef0518e9ce1a54bc38b40e9711cf3097f` was then published through the standard gated Linux deployment. All 87 tests and the updates SQL scenarios passed, followed by lint, typecheck, a production dependency audit with zero vulnerabilities, the optimized build, Server Action continuity and candidate/local/public exact-release checks. A separate post-release check confirmed that lumyn, jebu and lumyn-messenger-baseline are online and that private-media/deletion flags remain 0. The existing Windows installer bytes passed their pinned verification; its version was not changed.

Archive SHA-256: `ce5e4ce0257425a96643e0ff44235bda483b144c50ee152a76f35ea40deb1180`. Rollback directory: `/home/ubuntu/lumyn.before-de921a3ef0518e9ce1a54bc38b40e9711cf3097f`. The additive schema can remain in place if the previous application is restored. No unrelated application was restarted.

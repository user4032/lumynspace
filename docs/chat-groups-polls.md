# Group conversations and polls

Migration `0045_chat_groups_polls.sql` adds group description/avatar metadata, protected system and forwarding message context, public poll metadata and private poll votes. The user confirmed applying `supabase/apply-chat-groups-polls.sql` to production on 2026-11-23. The matching SQL passed isolated tests and a full-schema staging transaction; all synthetic transaction data was rolled back.

Group metadata is editable by the creator while still a member. Membership triggers record joins, departures and removals. Clients cannot forge system events. Forward attribution is derived in a database trigger from a message accessible to the sender; changed text is refused, and later editing removes the attribution. Forwarded polls retain a text snapshot rather than exposing the original group's live voting.

Polls are created in groups through the attachment menu. Metadata is immutable to authenticated REST clients. Votes have no authenticated grants and live outside the public API schema. Guarded RPCs enforce membership, account/session/MFA status, option boundaries, multiple/single selection, deadlines and change rules. Row locking serializes votes and closure. Only named polls return voters. The creator may close early while still a member. Retrying creation uses the same message UUID. Anonymous votes are not added to Realtime.

Waveforms use normalized RMS envelopes decoded from actual audio, lazily for visible messages with a bounded cache and serial decoding. Failed analysis keeps a neutral seek track. Private cached envelopes are cleared when the signed URL cache is invalidated. Audio messages retain seeking, playback rates, volume and mute, without a second outer bubble.

Signed URL invalidation now follows account/session changes and sign-out rather than every token refresh. Existing worker authorization, account isolation and revocation requirements remain in place. Historical reaction fetches never animate; visible live insertions and deliberate local additions produce a short animation, with reduced motion support.

Post templates are device-local and scoped by account; the UI explicitly says so. Applying a template preserves existing draft text and enforces the 2000-character post limit. Built-in templates provide writing structure rather than adding a title alone.

Browser checks on synthetic staging data exercised group editing, keyboard mention selection, real waveform variation/playback, visible live reaction animation without replay on reload, named multiple-choice voting, voter results and early closure. The 390px chat passed the overflow/centered mobile brand checks. Poll creation lives in the attachment menu to preserve input space on mobile. A separate template check passed creation, local saving and application; dialog clicks no longer collapse an empty composer. Synthetic groups and uploaded audio were removed after every run.

The mobile header keeps its hamburger menu and centers a non-link brand. A per-tab session claim plays the word-to-star introduction once; reduced motion uses the static star. Account/theme/language/sign-out actions remain accessible through the mobile sidebar account menu. Desktop controls are retained, including narrow native windows.

Published 2026-11-23: source `f697cd25cc3ebaf42855df8412aba49aa0544fcd`, archive SHA-256 `2bf1438bf8b12c4aa2b704033590c212ada193c3e64c485dcd088025d84f8b6a`. All 115 Linux tests, updates SQL checks, lint, typecheck, zero runtime vulnerabilities, production build and standard action/schema checks passed. Candidate, local and public release verification passed. Rollback: `/home/ubuntu/lumyn.before-f697cd25cc3ebaf42855df8412aba49aa0544fcd`. All three PM2 applications remain online. The existing Windows 0.1.6 installer and private-media/deletion rollout flags are unchanged. The old editor integration check now exercises applying a structured template while preserving formatted draft text.

The reader-facing news article is `docs/updates/lumyn-profiles-chats-mobile.uk.md`; it covers the cumulative changes since the desktop 0.1.6 announcement and is prepared for publication by the user.

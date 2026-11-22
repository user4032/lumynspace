# Chat workspace, 21 November 2026

Messages use the available desktop width with a conversation list, the thread and a right dock from 1280px. The dock initially shows the existing participant/group information and shared media. Its Profile/Clips tabs support keyboard navigation. Closing Profile switches to Clips; closing Clips hides the dock and returns focus to the information button. Narrow screens retain the full-width thread and an explicit information overlay.

Clips load only when requested, through an authenticated Server Action and the existing viewer-scoped feed. They reuse the actual ClipsFeed, lights, comments, sharing and playback preferences. The embedded feed fills its own panel, confines scrolling, does not intercept arrow keys outside it and unmounts playback when closed. Empty and failed loading states are separate, with retry on failure. Local mock mode intentionally does not invent clips.

Sending no longer disables the entire composer. As of the 22 November chat-tools package, the submitted text and file bytes are committed to the account's local IndexedDB outbox before that draft clears. The composer immediately accepts the next draft; a failed local write keeps the original draft and attachments. Transport failures retain the submitted message in the visible queue. Focus returns synchronously when sending, never asynchronously after a late response; choosing another control while a request is pending does not lose that focus. See [chat tools](./chat-tools.md) for delivery and storage limits.

Message padding, dates and attachment frames are more compact. Photos preserve their proportions and have a narrow frame. Short conversations sit above the composer. The thread follows loaded image/video size changes while the reader is near its end; reading older messages does not force a jump to new messages. Phone controls and the existing bottom navigation remain separate.

`scripts/check-chat-workspace.mjs` runs on isolated mock conversations only. It delays the real mock Server Action response, types the next draft during the delay, attempts repeated Enter, tests a failure, verifies button/keyboard focus, dock closing and switching, 1280/1440/1920px layouts, phone details, a local image fixture and scrolling after image decoding. Both themes pass. Existing layout, desktop-shell and mobile-navigation checks pass as well. The screenshots use synthetic demo conversations and a local media fixture, not real accounts or messages.

The desktop installer itself is unchanged. The original 21 November workspace layout required no database migration. The later chat-tools package requires migration 0040; privacy/deletion feature flags remain unchanged.

## Publication

Published application source: `5eeb736b7ba7b0f31034f74a3f53fd72e50d564b`. The gated Linux deployment completed tests, updates SQL scenarios, lint, typecheck, runtime dependency audit, build, Server Action continuity and candidate/local/public release verification. A separate public verification confirmed the exact release and installer bytes. Archive SHA-256: `30f57072c9500b84a0d346f787247c5ba8986edab5b06b9612fa45d3e28ddb5f`. Rollback directory: `/home/ubuntu/lumyn.before-5eeb736b7ba7b0f31034f74a3f53fd72e50d564b`. Unrelated applications were not restarted.

Real chat Realtime was subsequently checked only with synthetic users in the separate hosted staging project: sender/member delivery, nonmember denial, membership revocation/history denial and the read-receipt RPC passed after PostgreSQL subscription readiness. See [staging validation](./staging-validation.md) for the initial delivery timeout and remaining service-boundary gates. These results do not imply that private production conversations were read or changed.

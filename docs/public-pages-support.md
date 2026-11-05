# Public pages and support

Public pages observe the real Supabase session. Signed-in, non-anonymous visitors see the shared account menu and a header return action. Welcome hides login/invite/waitlist actions for these visitors. Guest state is separate from session initialization; late profile responses cannot restore an account after logout or an account switch.

Theme selection uses an indicator scoped to each switcher. Its initial position is static; sliding is enabled only by selecting a theme. There is no shared animation layout identifier between pages or menus.

Contact sends plain-text support messages through the existing server SMTP configuration. Set `SUPPORT_TO` privately on the host; it is not a public environment variable. `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` and `MAIL_FROM` use the existing mail setup. The server controls sender and recipient; Reply-To is the validated visitor email. Delivery success is reported only after SMTP accepts the configured recipient. SMTP acceptance does not guarantee inbox placement.

`NEXT_PUBLIC_SITE_URL` defines the allowed form Origin (default `https://lumyn.space`). Set it to the actual local origin for local development. The support route uses the default Node.js runtime; Cache Components does not permit a route-level runtime export.

Requests require a matching site Origin, valid bounded fields and a UUID. The body is limited to 16 KiB. There is a honeypot, per-email (3/hour), per-IP (5/hour) and global (60/hour) attempt limit. Nginx must overwrite X-Real-IP with the client address; this was verified on the current host. Quotas and successful retry identities are held in the single application process for one hour and reset when it restarts. Retry identities suppress duplicate sends after successful acceptance; changed payloads require a fresh identity. Provider failures preserve the form text and permit another attempt within the quotas.

Candidate checks require support configuration. Release checks render Contact/Terms/Privacy, fetch the supplied Telegram asset, and exercise invalid support input without sending mail. Unit/component tests use fake mail delivery; the live SMTP connection/authentication was verified without a test message. End-to-end Gmail inbox placement and authenticated visual checks remain unverified.

Welcome copy was checked against live read-only Glow RPC values: base 24 hours, one hour per light, maximum 72 hours, permanent conversion at 25 lights. The demonstration preserves permanent conversion after removing a light. Ordinary posts have no expiry requirement. The tuner percentages are explicitly illustrative; Following and explicit pagination are described using current terminology.

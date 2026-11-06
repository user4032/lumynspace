# Windows app, downloads and recent login

`/download` provides the real Windows x64 installer, version/size/SHA-256, requirements, installation steps and support. Links appear in Welcome, public footers and the account menu. The historical `/download` redirect was removed; `/apps` now redirects to the download page. The Windows app uses WinForms/.NET Framework 4.8 and the evergreen WebView2 Runtime; its installer adds missing WebView2 from Microsoft's signed bootstrapper, per-user shortcuts and an uninstall entry. Application files are removable through Windows settings. Existing WebView2 profile data is retained during uninstall, as disclosed in Privacy.

The installer is unsigned. The download page discloses the possible Windows SmartScreen publisher warning. No paid signing certificate, native updater, offline chat or background-notification guarantee is implied. Web content updates with the site; updated native installers require a new version and file. The initial build targets Windows 10/11 x64. Physical-device testing of older Windows versions remains pending.

## Recent login

On this browser/device, a bounded local record retains the last verified account's ID, display name, username, email, public avatar URL, successful provider and time for up to 30 days. Passwords, access/refresh tokens and signed private-media URLs are excluded. Logout preserves the hint; the X button or Other Account clears it. Email return fills only the email field; OAuth return starts a new verified flow. For an already active session, the account card offers Continue and Other Account after session/MFA verification. Login forms remain mounted, including an in-progress second-factor challenge.

Provider attempts are temporary session-storage hints, committed only after genuine Auth user/session and MFA checks. Starting or failing OAuth does not mark it as successful. Existing sessions with one unambiguous provider may initialize the hint; linked providers are not guessed. Async generation checks prevent late profile responses after logout/account switching from replacing history. Blocked local storage cannot prevent authentication.

## Desktop OAuth

WebView2 owns the Supabase browser SDK and its PKCE verifier. Google/GitHub buttons request a PKCE authorization URL with skipBrowserRedirect and send only that generated URL through a narrowly scoped native bridge. Native validation requires the exact Supabase project host, HTTPS, supported provider, S256 challenge, exact Lumyn callback origin/path, loopback port and nonce. OAuth runs in the user's normal browser.

`/auth/callback` forwards the one-time authorization code to `127.0.0.1` only for a validated desktop port/nonce. It does not exchange the desktop code using the browser's cookies. A bounded TCP loopback listener checks Host, path, method, nonce, time and replay, then navigates the app to `/auth/desktop#...`. That page removes the fragment and exchanges the code using the app's original PKCE verifier. Automatic SDK URL detection is disabled specifically on this page so initialization cannot race its manual code exchange; a regression uses the real installed Supabase SDK and a fixture verifier. No access/refresh token is placed in a URL or copied from the user's browser. The app receives its own Auth session, and normal MFA/session-revocation protections remain in effect. Desktop User-Agent entries are labeled Lumyn for Windows in Devices.

External navigation is restricted; user-activated web/mail links open the default handler. Native messages from foreign origins or arbitrary authorization URLs are rejected. Camera, microphone and clipboard-read requests require a native user confirmation for the trusted app origin. There is no Node bridge or arbitrary command API exposed to web content.

## Build and release

Use Windows with .NET Framework 4.8 and PowerShell 7:

1. `pwsh -File desktop/prepare.ps1`: obtain pinned Microsoft SDK/bootstrapper and NSIS from their official sources and verify SHA-256.
2. `pwsh -File desktop/build.ps1`: verify Microsoft signatures, derive the icon from the existing Lumyn asset, compile the app and native policy tests, build NSIS, and update `desktop/release.json` from the exact produced installer.
3. `pwsh -File desktop/test-installer.ps1`: install only into a unique workspace test directory with /TEST, launch an invisible isolated-profile WebView2 smoke check, uninstall it and check the real uninstall registry entry remains unchanged. Optional -LocalUrl accepts a local mock site. No existing browser profile or real account is used.

Build outputs and tool downloads are ignored by Git. Upload the exact installer under `/home/ubuntu/lumyn-downloads/` before promoting the website. Development reads only `desktop/dist/`; production uses the fixed external download directory, keeping filesystem tracing bounded. `/api/download/windows?v=...` checks the pinned name, size and full SHA-256 before serving it with attachment headers; GET and HEAD are supported. Version files must be immutable after publication. Candidate/public release checks require the installer to be present with matching metadata.

Tests cover local hint expiry/removal/secret exclusion, MFA and stale profile callbacks, native-vs-web OAuth options, Strict Mode code exchange, loopback redirect validation, download integrity/tampering and native URL/real loopback policy. The localhost-only headless `scripts/check-download-login.mjs` verifies the actual downloaded PE bytes/checksum, recent card, badge, forgetting, empty password/email-only fill and mobile/desktop layout. Screenshots were inspected. Native install/launch/uninstall and live public guest page load passed on this Windows host. End-to-end sign-in using a real Google/GitHub identity was not automated and remains a manual validation item.

References: [Microsoft WebView2 distribution](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/distribution), [Supabase PKCE](https://supabase.com/docs/guides/auth/sessions/pkce-flow), [Supabase redirect validation source](https://github.com/supabase/auth/blob/master/internal/utilities/request.go), [NSIS documentation](https://nsis.sourceforge.io/Docs/).

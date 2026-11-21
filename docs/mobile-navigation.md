# Mobile navigation, 21 November 2026

The phone dock follows Home, Clips, Search, Messages, Profile. Search opens the existing search dialog; Profile uses the signed-in viewer's username. Unread chat counts remain available; notifications remain in the header and full navigation.

The floating dock uses a single 20px backdrop blur, a neutral translucent surface, an inset light edge and a transform-only selection transition. The drawer uses the same restrained material. No continuous animation, canvas screenshot loop or DOM duplication is involved. Both themes, reduced motion, increased contrast, reduced transparency and opaque fallbacks are supported. This is a web approximation, not Apple's native Liquid Glass rendering.

The content reserve is shared through `--mobile-nav-space`, including the iPhone bottom safe area. Chats keep the composer above the dock. Clips extend behind the material; the author's information and action buttons stay above it. Desktop navigation is unchanged.

QR approval has an explicit **Повернутися до Lumyn** link to `/settings/devices` in pending, approved, rejected, expired and error states. It works on a direct PWA visit without relying on browser history. Approval permissions, expiry, polling proof and MFA are unchanged.

Browser marks are local PNG assets from [Browser Logos](https://github.com/alrra/browser-logos/tree/58881b84c4d73adc03c06fa2c275a7abee02d935), pinned to that revision. Their source descriptions and MIT license are distributed in `public/browser-logos`. The marks identify their respective browser owners; Lumyn does not claim ownership. Unknown agents retain a generic globe and the native Lumyn app retains its own mark.

Design references: [Apple Materials](https://developer.apple.com/design/human-interface-guidelines/materials), [Meet Liquid Glass](https://developer.apple.com/videos/play/wwdc2025/219/), [WebKit backdrop filters](https://webkit.org/blog/3632/introducing-backdrop-filters/), and [WebKit SVG backdrop limitation](https://bugs.webkit.org/show_bug.cgi?id=245510). Backdrop blur is not the same as native light refraction; the implementation prioritizes iPhone/Safari compatibility and legible controls.

Polish workflow informed by unslop by [Damir Sokolovsky / @heydamir](https://x.com/heydamir), CC BY 4.0; original [skill](https://heydamir.design/unslop). Lumyn's logo, palette and content were preserved; the requested navigation order and glass treatment were explicit user requirements.

`scripts/check-mobile-navigation.mjs` uses only an isolated local mock instance. It checks 320/390/430/767px, touch targets of at least 44px, search, profile, chat clearance, an emulated 34px safe inset, local logo loading, increased contrast, desktop hiding and all four QR outcome states. Developer-only Next.js controls are hidden in that test; uncaught application errors still fail it. Physical iPhone/PWA, actual camera approval and native optical equivalence have not been claimed.

Published source: `4a9154de922b994bd398e426d934edb11e2116be`, source archive SHA-256 `5352821b7b7b33aac916db1849c0beaabe4666be6b166d3b0aed48a03ed2c2e6`. All 80 Linux tests, updates SQL suite, lint, typecheck, runtime audit (0), production build, article action continuity and candidate/local/public checks passed. The mobile script, desktop shell script and existing layout script passed locally; screenshots in both themes were inspected. Rollback directory: `/home/ubuntu/lumyn.before-4a9154de922b994bd398e426d934edb11e2116be`. Private-media and deletion flags remain `0`; no production database migration or installer rebuild was needed.

A public, anonymous browser smoke check also verified the exact health release, six valid PNG assets, the delivered CSS variable and the return link from an invalid QR URL. It did not create or approve a real sign-in request. All existing PM2 applications remained online after deployment.

# Wet glass public buttons — 2026-11-23

Reservation and download controls now share `public-glass-button`: the public header, welcome reservation CTA/form and Windows installer CTA. The reference is the supplied Mira header action dump and [Mira](https://mira.tg/): 8% white fill in dark mode, 15px backdrop blur and a 40% white inset edge. A restrained neutral highlight adds the wet finish. Light mode uses a translucent white surface with dark text and a darker lower rim.

The effect is scoped to explicitly marked buttons and imported after the existing public-page styles. Hover, keyboard focus, disabled form behavior and original destinations remain intact. Reduced motion, reduced transparency and forced colors have CSS fallbacks. No dependency or installer change.

Targeted ESLint passed. Local Chrome checks covered welcome/download in dark desktop, dark phone and light desktop, plus 320px widths: loaded effect, no page errors/overflow, focus outline, disabled reservation submission and unchanged reservation/installer destinations. No reservation was submitted.

Source: `6474b55c518054353ad8f596ad45e009c4fe2890`.

Archive SHA-256: `f2c934ab82b16c5a155ccc4ee6884cab09db88b5065381f95487e26c6c05dbc1`.

Published successfully, then retained in the expanded welcome release `aaaf201418fb002f1f60b64cfbcede3050cfce7e`. The standard server release gates passed. Final public Chrome checks on welcome/download passed in dark desktop, dark phone and light desktop: translucent fill, blur, visible keyboard focus, disabled reservation submission, unchanged destinations and no page errors/overflow. [Verification](screenshots/wet-glass-20261123/verification.json).

- [Welcome desktop](screenshots/wet-glass-20261123/welcome-desktop-dark.png)
- [Download phone](screenshots/wet-glass-20261123/download-mobile-dark.png)
- [Welcome light theme](screenshots/wet-glass-20261123/welcome-desktop-light.png)

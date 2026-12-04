import test from "node:test"
import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { PathnameContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime"
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime"
import { I18nProvider } from "../src/lib/i18n/context"
import Module, { createRequire } from "node:module"
import type { PublicAccount } from "../src/lib/public-account"
import { TooltipProvider } from "../src/components/ui/tooltip"

test("welcome keeps its return action in the body; informational pages retain header navigation and return controls", async () => {
  const require = createRequire(import.meta.url), guard = require.resolve("server-only"), previous = require.cache[guard]
  const serverEnvironment = new Module(guard)
  serverEnvironment.exports = {}; serverEnvironment.loaded = true; require.cache[guard] = serverEnvironment
  const { PublicAccountContext } = await import("../src/components/public-account")
  const { LandingContent } = await import("../src/components/landing/landing-view")
  const { LegalShellContent } = await import("../src/components/legal-shell")
  if (previous) require.cache[guard] = previous; else delete require.cache[guard]
  const signed: PublicAccount = { status: "signed-in", email: "builder@example.com", user: { id: "one", username: "builder", name: "Builder", joinedAt: "2026-01-01", bio: "", status: "", followers: 0, following: 0, postsCount: 0 } }
  const router = { bfcacheId: "test", back() {}, forward() {}, refresh() {}, hmrRefresh() {}, push() {}, replace() {}, prefetch() {} }
  const render = (account: PublicAccount, legal = false) => renderToStaticMarkup(<AppRouterContext.Provider value={router}><I18nProvider locale="uk"><TooltipProvider><PathnameContext.Provider value="/about"><PublicAccountContext.Provider value={account}>{legal ? <LegalShellContent><p>Body</p></LegalShellContent> : <LandingContent />}</PublicAccountContext.Provider></PathnameContext.Provider></TooltipProvider></I18nProvider></AppRouterContext.Provider>)
  const html = render(signed)
  assert.doesNotMatch(html, /href="\/login"|href="\/onboarding"|href="#waitlist"|Забронювати нік/)
  assert.match(html, /Меню акаунта @builder/)
  assert.match(html, /Lumyn — на головну/)
  assert.match(html, /Повернутися у стрічку/)
  assert.match(html, /25 світел/)
  assert.match(html, /class="welcome-real-feed"/)
  assert.match(html, /(?:%2F|\/)mock(?:%2F|\/)welcome-cat\.jpg/i)
  assert.match(html, /role="tab"[^>]*aria-selected="true"[^>]*>Для вас/)
  assert.doesNotMatch(html, /href="\/post\/welcome-(example|featured)/)
  assert.match(html, /href="\/settings\/privacy#x-import"/)
  assert.match(html, /href="\/settings#style"/)
  assert.match(html, /Spotify до Last.fm/)
  assert.match(html, /welcome-import-source/)
  assert.match(html, /welcome-source-logo/)
  assert.doesNotMatch(html, /«Коло»|майже назавжди/)
  const guest = render({ status: "guest", user: null, email: "" })
  assert.match(guest, /href="\/login"/)
  assert.match(guest, /href="#waitlist"/)
  assert.match(guest, /href="\/login\?next=%2Fsettings%23style"/)
  assert.match(guest, /href="\/demo">Переглянути стрічку/)
  assert.doesNotMatch(guest, /Повернутися у стрічку|Меню акаунта/)
  const legal = render(signed, true)
  const header = legal.slice(legal.indexOf("<header"), legal.indexOf("</header>"))
  const main = legal.slice(legal.indexOf("<main"), legal.indexOf("</main>"))
  assert.match(header, /Повернутися в програму/)
  assert.doesNotMatch(main, /Повернутися в програму/)
  assert.match(header, /Інформаційні сторінки/)
  assert.doesNotMatch(main, /Інформаційні сторінки/)
  assert.match(legal, /welcome-atmosphere/)
  assert.match(header, /data-public-header/)
  assert.match(header, /Меню акаунта/)
  assert.match(header, /Завантажити/)
  assert.doesNotMatch(render({ status: "guest", user: null, email: "" }, true), /Повернутися в програму/)
})

test("public CTAs share the Mira pill shape while code login stays a plain animated button", async () => {
  const [pillCss, glassCss] = await Promise.all([
    readFile(new URL("../src/app/liquid-glass-buttons.css", import.meta.url), "utf8"),
    readFile(new URL("../src/app/public-glass-button.css", import.meta.url), "utf8"),
  ])
  for (const token of [
    "--mira-pill-height: 50px",
    "--mira-pill-radius: 32px",
    "--mira-pill-padding: 24px",
    "--mira-compact-height: 32px",
    "--mira-compact-padding: 12px",
    "rgb(255 255 255 / .14)",
    "letter-spacing: -.43px",
    "gap: 6px",
  ]) assert.ok(pillCss.includes(token) || glassCss.includes(token), token)
  assert.match(pillCss, /\.public-glass-button\[data-size="lg"\],\s*\.welcome-secondary/)
  assert.match(pillCss, /\.public-glass-button\[data-size="sm"\]\s*\{[^}]*height:\s*var\(--mira-compact-height\)/)
  assert.match(pillCss, /\.welcome-secondary:not\(:disabled\):hover\s*>\s*svg/)
  assert.doesNotMatch(pillCss, /\.welcome-secondary::before|\.welcome-secondary::after|backdrop-filter:\s*blur/)
  assert.doesNotMatch(glassCss, /backdrop-filter:\s*blur|radial-gradient|feTurbulence/)
})

test("desktop navigation and the bottom dock keep flat surfaces", async () => {
  const css = await readFile(new URL("../src/app/glass-refinement.css", import.meta.url), "utf8")
  assert.match(css, /--mira-side-fill:/)
  assert.match(css, /\.lumyn-mega-menu\s*\{[^}]*backdrop-filter:\s*none/)
  assert.match(css, /\.lumyn-mega-menu::before\s*\{\s*display:\s*none/)
  assert.match(css, /rgb\(255 255 255 \/ \.28\) -1px -1px 0 0 inset/)
  assert.doesNotMatch(css, /\.lumyn-mega-menu\s*\{[^}]*backdrop-filter:\s*var\(--lumyn-glass-filter\)/)
  assert.match(css, /\.mobile-nav-glass\s*\{[^}]*backdrop-filter:\s*none/)
  assert.match(css, /\.mobile-nav-dock::before\s*\{[^}]*linear-gradient/)
  assert.doesNotMatch(css, /\.mobile-nav-glass\s*\{[^}]*backdrop-filter:\s*var\(--lumyn-glass-filter\)/)
})

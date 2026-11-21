import assert from "node:assert/strict"
import { mkdir } from "node:fs/promises"
import { resolve } from "node:path"

const origin = new URL(process.env.LUMYN_LAYOUT_URL || "http://127.0.0.1:3000")
assert.ok(["127.0.0.1", "localhost"].includes(origin.hostname), "Use isolated local mock data")
const { chromium } = await import(process.env.LUMYN_PLAYWRIGHT_MODULE || "playwright")
const browser = await chromium.launch({ headless: true, executablePath: process.env.LUMYN_CHROME_PATH })
const output = resolve("node_modules/.lumyn-layout-results")
await mkdir(output, { recursive: true })
const checks = []
const id = "00000000-0000-4000-8000-000000000001"
try {
  for (const theme of ["dark", "light"]) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: theme, isMobile: true, hasTouch: true, reducedMotion: "reduce", serviceWorkers: "block" })
    await context.addInitScript(theme => {
      localStorage.setItem("theme", theme)
      document.addEventListener("DOMContentLoaded", () => {
        const style = document.createElement("style")
        style.textContent = "nextjs-portal{display:none}"
        document.head.append(style)
      }, { once: true })
    }, theme)
    await context.route("**/*", route => new URL(route.request().url()).origin === origin.origin || route.request().url().startsWith("data:") ? route.continue() : route.abort())
    const page = await context.newPage()
    const errors = []
    page.on("pageerror", error => errors.push(error.message))
    await page.goto(new URL("/messages", origin).href, { waitUntil: "networkidle" })
    const nav = page.locator("[data-mobile-nav]")
    const controls = nav.locator("a, button")
    assert.deepEqual(await controls.evaluateAll(items => items.map(item => item.getAttribute("aria-label")?.split(" · ")[0])), ["Головна", "Кліпи", "Пошук", "Повідомлення", "Профіль"])
    for (const width of [320, 390, 430, 767]) {
      await page.setViewportSize({ width, height: 844 })
      const bounds = await nav.locator("ul").boundingBox()
      assert.ok(bounds.x >= 12 && bounds.x + bounds.width <= width - 11, "dock stays inside the screen")
      for (const control of await controls.all()) {
        const box = await control.boundingBox()
        assert.ok(box.width >= 44 && box.height >= 44, "every target is at least 44px")
      }
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "no horizontal overflow")
    }
    await page.setViewportSize({ width: 390, height: 844 })
    await nav.getByRole("button", { name: "Пошук", exact: true }).tap()
    await page.getByRole("combobox").waitFor({ state: "visible" })
    assert.equal(await nav.locator("button").getAttribute("aria-expanded"), "true")
    await page.keyboard.press("Escape")
    await nav.getByRole("link", { name: "Кліпи", exact: true }).tap()
    await page.waitForURL("**/clips")
    assert.equal(await nav.getByRole("link", { name: "Кліпи", exact: true }).getAttribute("aria-current"), "page")
    await page.goto(new URL("/messages", origin).href, { waitUntil: "networkidle" })
    const chatHref = await page.locator('a[href^="/messages/"]').first().getAttribute("href")
    assert.ok(chatHref)
    await page.goto(new URL(chatHref, origin).href, { waitUntil: "networkidle" })
    const composer = await page.locator("[data-chat-composer]").boundingBox()
    const dock = await nav.locator("ul").boundingBox()
    assert.ok(composer.y + composer.height <= dock.y - 4, "dock never covers the composer")
    await page.screenshot({ path: resolve(output, `mobile-glass-chat-${theme}.png`) })
    const profileHref = await nav.getByRole("link", { name: "Профіль", exact: true }).getAttribute("href")
    await nav.getByRole("link", { name: "Профіль", exact: true }).tap()
    await page.waitForURL(new URL(profileHref, origin).href)
    assert.equal(await nav.getByRole("link", { name: "Профіль", exact: true }).getAttribute("aria-current"), "page")
    await page.goto(new URL("/settings/devices", origin).href, { waitUntil: "networkidle" })
    await page.locator('img[src="/browser-logos/chrome.png"]').waitFor()
    await page.locator('img[src="/browser-logos/chrome.png"]').evaluate(img => img.decode())
    assert.ok(await page.locator('img[src="/browser-logos/chrome.png"]').evaluate(img => img.complete && img.naturalWidth > 0), "original browser asset loads locally")
    for (const name of ["chrome", "edge", "firefox", "safari", "opera", "samsung-internet"]) {
      const response = await context.request.get(new URL(`/browser-logos/${name}.png`, origin).href)
      assert.equal(response.status(), 200)
      assert.match(response.headers()["content-type"], /image\/png/)
    }
    await page.locator("header").getByRole("button", { name: "Відкрити меню", exact: true }).tap()
    await page.locator(".lumyn-mobile-sheet").waitFor({ state: "visible" })
    await page.locator(".lumyn-mobile-sheet").evaluate(node => Promise.all(node.getAnimations().map(animation => animation.finished)))
    await page.screenshot({ path: resolve(output, `mobile-glass-menu-${theme}.png`) })
    await page.keyboard.press("Escape")
    await page.goto(new URL(chatHref, origin).href, { waitUntil: "networkidle" })
    await page.addStyleTag({ content: ":root{--mobile-nav-space:calc(5.5rem + 34px)} .mobile-nav-dock{bottom:46px}" })
    const safeComposer = await page.locator("[data-chat-composer]").boundingBox()
    const safeDock = await nav.locator("ul").boundingBox()
    assert.ok(safeComposer.y + safeComposer.height <= safeDock.y - 4, "34px safe area preserves composer access")
    await page.emulateMedia({ contrast: "more" })
    assert.equal(await nav.locator("ul").evaluate(node => getComputedStyle(node).backdropFilter), "none")
    await page.setViewportSize({ width: 1024, height: 844 })
    assert.equal(await nav.isVisible(), false, "mobile dock hidden on desktop")
    await page.setViewportSize({ width: 390, height: 844 })
    for (const status of ["pending", "approved", "rejected", "expired"]) {
      await page.route("**/api/auth/device-link/review", route => route.fulfill({ contentType: "application/json", body: JSON.stringify({ request: { status, device: "Chrome · Windows", code: "1738" }, account: "demo" }) }))
      await page.goto(new URL(`/auth/device?id=${id}`, origin).href, { waitUntil: "networkidle" })
      await page.getByRole("heading", { name: status === "approved" ? "Вхід дозволено" : status === "rejected" ? "Вхід відхилено" : status === "expired" ? "Запит застарів" : "Підключити пристрій?" }).waitFor()
      const back = page.getByRole("link", { name: "Повернутися до Lumyn" })
      assert.equal(await back.getAttribute("href"), "/settings/devices", "return works even without browser history")
      if (status === "approved") {
        await page.screenshot({ path: resolve(output, `qr-return-${theme}.png`) })
        await back.tap()
        await page.waitForURL("**/settings/devices")
      }
      await page.unroute("**/api/auth/device-link/review")
    }
    checks.push({ theme, orderedNavigation: true, touchTargets: true, search: true, profile: true, composerClear: true, safeArea: true, originalLogos: 6, qrReturnStates: 4 })
    assert.deepEqual(errors, [], "no uncaught application errors")
    await context.close()
  }
  console.log(JSON.stringify({ event: "mobile_navigation_verified", checks, output }))
} finally { await browser.close() }

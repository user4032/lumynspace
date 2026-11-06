import assert from "node:assert/strict"
import { mkdir } from "node:fs/promises"
import { resolve } from "node:path"

const origin = new URL(process.env.LUMYN_LAYOUT_URL || "http://127.0.0.1:3000")
assert.ok(["127.0.0.1", "localhost"].includes(origin.hostname), "Use an isolated local mock instance")
const { chromium } = await import(process.env.LUMYN_PLAYWRIGHT_MODULE || "playwright")
const output = resolve(process.env.LUMYN_LAYOUT_OUTPUT || "node_modules/.lumyn-layout-results")
await mkdir(output, { recursive: true })
const browser = await chromium.launch({ headless: true, ...(process.env.LUMYN_CHROME_PATH ? { executablePath: process.env.LUMYN_CHROME_PATH } : {}) })
const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, colorScheme: "dark", reducedMotion: "reduce", serviceWorkers: "block" })
await context.route("**/*", route => {
  const url = new URL(route.request().url())
  return url.origin === origin.origin || ["data:", "blob:"].includes(url.protocol) ? route.continue() : route.abort()
})
const page = await context.newPage()
const errors = []
page.on("pageerror", error => errors.push(error.message))
const near = (actual, expected, message) => assert.ok(Math.abs(actual - expected) <= 1, `${message}: ${actual} vs ${expected}`)
const toggle = page.locator('button[aria-controls="lumyn-sidebar"]')
const rect = selector => page.locator(selector).boundingBox()
const checks = []
try {
  for (const width of [1920, 1440, 1280, 1024]) {
    await page.setViewportSize({ width, height: 1080 })
    await page.goto(origin.href, { waitUntil: "networkidle" })
    await page.waitForFunction(() => document.querySelector('button[aria-controls="lumyn-sidebar"]')?.disabled === false)
    if (await toggle.getAttribute("aria-expanded") === "true") await toggle.click()
    const closed = await rect("#content")
    await page.mouse.move(width / 2, 60)
    const closedHandle = await toggle.evaluate(element => ({background:getComputedStyle(element).backgroundColor,color:getComputedStyle(element).color}))
    assert.equal(closedHandle.background,"rgba(0, 0, 0, 0)","closed arrow has no background")
    near(closed.x + closed.width / 2, width / 2, "closed menu: feed centered in viewport")
    await toggle.click()
    const open = await rect("#content")
    await page.mouse.move(width / 2, 60)
    const openHandle = await toggle.evaluate(element => ({background:getComputedStyle(element).backgroundColor,color:getComputedStyle(element).color,border:getComputedStyle(element).borderWidth,shadow:getComputedStyle(element).boxShadow}))
    assert.equal(openHandle.background,"rgba(0, 0, 0, 0)","expanded line has no gray rectangle")
    assert.equal(openHandle.color,closedHandle.color,"line and arrow share the same color")
    assert.equal(openHandle.border,"0px","edge handle has no border")
    assert.match(openHandle.shadow,/^none$|^(?:rgba\(0, 0, 0, 0\) 0px 0px 0px 0px(?:, )?)+$/,"edge handle has no visible shadow")
    await toggle.hover()
    assert.equal(await toggle.evaluate(element=>getComputedStyle(element).backgroundColor),"rgba(0, 0, 0, 0)","hovered line has no background")
    near(open.x, closed.x, "menu does not move the feed")
    near(open.width, closed.width, "menu does not resize the feed")
    assert.ok((await rect("#lumyn-sidebar")).x + (await rect("#lumyn-sidebar")).width <= open.x, "sidebar does not cover the feed")
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "no horizontal overflow")
    assert.equal(await page.locator('header button[aria-controls="lumyn-sidebar"]').count(), 0)
    if (width === 1920) {
      await page.screenshot({ path: resolve(output, "feed-open.png") })
      await toggle.click()
      await page.screenshot({ path: resolve(output, "feed-closed.png") })
    }
    checks.push({ width, centered: true, unchangedByMenu: true, feedWidth: open.width })
  }
  await page.setViewportSize({ width: 1920, height: 1080 })
  await page.goto(new URL("/", origin).href, { waitUntil: "networkidle" })
  const beforeFocus = await rect("#content")
  await page.getByRole("button", { name: "Режим фокуса", exact: true }).click()
  const focus = await rect("#content")
  near(focus.x, beforeFocus.x, "focus mode preserves feed position")
  near(focus.width, beforeFocus.width, "focus mode preserves feed width")
  await page.getByRole("button", { name: "Режим фокуса", exact: true }).click()

  for (const path of ["/about", "/guidelines", "/terms", "/privacy", "/contact"]) {
    await page.goto(new URL(path, origin).href, { waitUntil: "networkidle" })
    near((await rect('header a[aria-label="Lumyn — на головну"]')).x, 24, `${path}: logo near left edge`)
    near((await rect("header > div")).width, 1920, `${path}: header fills viewport`)
    const nav = await rect('nav[aria-label="Інформаційні сторінки"]')
    near(nav.x + nav.width / 2, 960, `${path}: page navigation centered in viewport`)
  }
  await page.goto(new URL("/about", origin).href, { waitUntil: "networkidle" })
  await page.screenshot({ path: resolve(output, "about.png") })

  await page.goto(new URL("/messages", origin).href, { waitUntil: "networkidle" })
  const chatHref = await page.locator('a[href^="/messages/"]').first().getAttribute("href")
  assert.ok(chatHref, "mock chat exists")
  await page.goto(new URL(chatHref, origin).href, { waitUntil: "networkidle" })
  for (const selector of ["[data-chat-history]", "[data-chat-composer]"]) {
    const size = await page.locator(selector).evaluate(element => {
      const parent = element.parentElement, style = getComputedStyle(parent)
      return { width: element.getBoundingClientRect().width, available: parent.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) }
    })
    near(size.width, size.available, `${selector}: fills available width`)
  }
  await page.screenshot({ path: resolve(output, "chat.png") })

  for (const width of [768, 390]) {
    await page.setViewportSize({ width, height: 844 })
    await page.goto(new URL("/", origin).href, { waitUntil: "networkidle" })
    const main = await rect("#content")
    near(main.width, Math.min(680, width), "mobile/tablet feed uses available width")
    near(main.x + main.width / 2, width / 2, "mobile/tablet feed remains centered")
    assert.equal(await toggle.isVisible(), false)
    await page.locator('header').getByRole("button", { name: "Відкрити меню", exact: true }).click()
    await page.getByRole("dialog").waitFor({ state: "visible" })
    await page.keyboard.press("Escape")
    await page.getByRole("dialog").waitFor({ state: "hidden" })
    assert.equal(await page.evaluate(() => document.body.hasAttribute("data-scroll-locked")), false)
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "mobile/tablet has no horizontal overflow")
    await page.screenshot({ path: resolve(output, `mobile-${width}.png`) })
  }
  assert.deepEqual(errors, [], "no uncaught browser errors")
  console.log(JSON.stringify({ event: "layout_browser_verified", checks, publicHeaders: 5, fullWidthChat: true, mobileDrawer: true, output }))
} finally { await context.close(); await browser.close() }

import assert from "node:assert/strict"
import { mkdir } from "node:fs/promises"
import { resolve } from "node:path"

const origin = new URL(process.env.LUMYN_LAYOUT_URL || "http://127.0.0.1:3000")
assert.ok(["127.0.0.1", "localhost"].includes(origin.hostname), "Use isolated mock conversations")
const { chromium } = await import(process.env.LUMYN_PLAYWRIGHT_MODULE || "playwright")
const browser = await chromium.launch({ headless: true, executablePath: process.env.LUMYN_CHROME_PATH })
const output = resolve("node_modules/.lumyn-layout-results")
await mkdir(output, { recursive: true })
const results = []
try {
  for (const theme of ["dark", "light"]) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 960 }, colorScheme: theme, reducedMotion: "reduce", serviceWorkers: "block" })
    await context.addInitScript(theme => {
      localStorage.setItem("theme", theme)
      document.addEventListener("DOMContentLoaded", () => { const style = document.createElement("style"); style.textContent = "nextjs-portal{display:none}"; document.head.append(style) }, { once: true })
    }, theme)
    let hold = null, heldRequests = 0
    await context.route("**/*", async route => {
      const request = route.request(), url = new URL(request.url())
      if (url.hostname === "media-fixture.invalid") return route.fulfill({ path: resolve("public/mock/photo-1.jpg"), contentType: "image/jpeg" })
      if (url.origin !== origin.origin && !["data:", "blob:"].includes(url.protocol)) return route.abort()
      if (hold && request.method() === "POST" && request.headers()["next-action"]) {
        const current = hold
        heldRequests++
        const response = await route.fetch()
        await current.promise
        return current.fail ? route.fulfill({ status: 500, body: "Fixture send failure" }) : route.fulfill({ response })
      }
      return route.continue()
    })
    const page = await context.newPage()
    await page.goto(new URL("/messages", origin).href, { waitUntil: "networkidle" })
    const href = await page.locator('a[href^="/messages/"]').first().getAttribute("href")
    assert.ok(href)
    await page.goto(new URL(href, origin).href, { waitUntil: "networkidle" })
    const dock = page.locator("[data-chat-side-panel]")
    await dock.waitFor()
    assert.equal(await dock.getByRole("tab", { name: "Профіль", exact: true }).getAttribute("aria-selected"), "true")
    for (const width of [1280, 1440, 1920]) {
      await page.setViewportSize({ width, height: 960 })
      const bounds = await page.locator("#content").boundingBox()
      assert.ok(bounds.width >= width - 2, "messenger uses the full desktop width")
      const thread = await page.locator("[data-chat-history]").boundingBox()
      assert.ok(thread.width >= 560, "chat retains usable space beside the dock")
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "no horizontal overflow")
    }
    await page.setViewportSize({ width: 1440, height: 960 })
    await page.screenshot({ path: resolve(output, `chat-workspace-${theme}.png`) })
    await dock.getByRole("button", { name: "Сховати профіль і показати кліпи" }).click()
    await dock.getByText("Кліпів поки немає", { exact: true }).waitFor()
    assert.equal(await dock.getByRole("tab", { name: "Кліпи", exact: true }).getAttribute("aria-selected"), "true")
    await dock.getByRole("tab", { name: "Кліпи", exact: true }).focus()
    await page.keyboard.press("ArrowLeft")
    assert.equal(await dock.getByRole("tab", { name: "Профіль", exact: true }).getAttribute("aria-selected"), "true")
    await page.keyboard.press("ArrowRight")
    await dock.getByText("Кліпів поки немає", { exact: true }).waitFor()
    await dock.getByRole("button", { name: "Сховати праву панель" }).click()
    await dock.waitFor({ state: "hidden" })
    const info = page.locator("[data-chat-thread]").getByRole("button", { name: "Інформація", exact: true })
    assert.ok(await info.evaluate(element => element === document.activeElement), "closing dock restores focus")
    await info.click()
    await dock.waitFor()

    const field = page.locator("[data-chat-composer] textarea")
    const send = page.locator('[data-chat-composer] button[type="submit"]')
    hold = { ...Promise.withResolvers(), fail: false }
    const before = heldRequests
    await field.fill("Перше повідомлення")
    await field.press("Enter")
    await page.waitForFunction(() => document.querySelector('fieldset[aria-busy="true"]'))
    assert.ok(await field.isEnabled(), "composer stays enabled while sending")
    assert.ok(await field.evaluate(element => element === document.activeElement), "Enter preserves typing focus")
    await page.keyboard.type("Одразу наступне")
    await page.keyboard.press("Enter")
    hold.resolve()
    await page.waitForFunction(() => document.querySelector('fieldset[aria-busy="false"]'))
    hold = null
    assert.equal(heldRequests - before, 1, "repeated Enter cannot duplicate the pending request")
    assert.equal(await field.inputValue(), "Одразу наступне", "late success keeps the next draft")
    assert.ok(await field.evaluate(element => element === document.activeElement))
    await send.click()
    await page.waitForFunction(() => document.querySelector('[data-chat-composer] textarea')?.value === "")
    assert.ok(await field.evaluate(element => element === document.activeElement), "send button returns to typing without another click")

    hold = { ...Promise.withResolvers(), fail: false }
    await field.fill("Запит без перехоплення фокуса")
    await field.press("Enter")
    await page.waitForFunction(() => document.querySelector('fieldset[aria-busy="true"]'))
    const search = page.getByPlaceholder("Пошук розмов", { exact: true })
    await search.click()
    hold.resolve()
    await page.waitForFunction(() => document.querySelector('fieldset[aria-busy="false"]'))
    hold = null
    assert.ok(await search.evaluate(element => element === document.activeElement), "late success does not steal focus from another control")

    hold = { ...Promise.withResolvers(), fail: true }
    await field.fill("Невдале надсилання")
    await field.press("Enter")
    await page.waitForFunction(() => document.querySelector('fieldset[aria-busy="true"]'))
    await page.keyboard.type(" + новий текст")
    hold.resolve()
    await page.waitForFunction(() => document.querySelector('fieldset[aria-busy="false"]'))
    hold = null
    assert.equal(await field.inputValue(), "Невдале надсилання + новий текст", "failure preserves the whole draft")
    await field.fill("https://media-fixture.invalid/storage/v1/object/public/post-media/photo.jpg")
    await send.click()
    await page.waitForFunction(() => document.querySelector('[data-chat-composer] textarea')?.value === "")
    const photo = page.locator('[data-chat-history] img[src^="https://media-fixture.invalid/"]')
    await photo.waitFor()
    await photo.evaluate(image => image.decode())
    await page.waitForFunction(() => {
      const scroller = document.querySelector("[data-chat-scroller]")
      return scroller && scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 2
    })
    const media = await photo.evaluate(image => ({ image: image.getBoundingClientRect().width, bubble: image.closest(".chat-bubble").getBoundingClientRect().width }))
    assert.ok(media.bubble - media.image <= 12, "media has a narrow frame instead of broad message padding")
    const scroller = page.locator("[data-chat-scroller]")
    await scroller.evaluate(element => { element.scrollTop = 0 })
    await page.getByText("Давай завтра созвонимось і все обговоримо", { exact: true }).waitFor()
    assert.ok(await scroller.evaluate(element => element.scrollTop < 5), "new incoming replies do not interrupt reading older messages")
    await scroller.evaluate(element => { element.scrollTop = element.scrollHeight })
    await page.screenshot({ path: resolve(output, `chat-workspace-${theme}.png`) })

    await page.setViewportSize({ width: 390, height: 844 })
    await dock.waitFor({ state: "hidden" })
    await info.click()
    await page.locator("[data-chat-info]").waitFor()
    await page.locator("[data-chat-info]").getByRole("button", { name: "Закрити", exact: true }).click()
    await page.locator("[data-chat-info]").waitFor({ state: "hidden" })
    assert.ok(await info.evaluate(element => element === document.activeElement), "phone details return focus to their trigger")
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "phone composer and bubbles fit the viewport")
    await page.screenshot({ path: resolve(output, `chat-workspace-phone-${theme}.png`) })
    results.push({ theme, wideDock: true, profileToClips: true, responsive: true, continuousTyping: true, lateDraftPreserved: true, failedDraftPreserved: true })
    await context.close()
  }
  console.log(JSON.stringify({ event: "chat_workspace_verified", results, output }))
} finally { await browser.close() }

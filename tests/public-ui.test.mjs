import test from "node:test"
import assert from "node:assert/strict"
import React, { act } from "react"
import { JSDOM } from "jsdom"
import Module, { createRequire } from "node:module"

test("theme indicators do not travel on remount; support retains failed text and reuses retry identity; Glow stays permanent", async () => {
  const dom = new JSDOM('<div id="root"></div>', { url: "https://lumyn.invalid", pretendToBeVisual: true })
  const previous = new Map()
  const expose = (name, value) => { previous.set(name, Object.getOwnPropertyDescriptor(globalThis, name)); Object.defineProperty(globalThis, name, { configurable: true, writable: true, value }) }
  const require = createRequire(import.meta.url), guard = require.resolve("server-only"), oldGuard = require.cache[guard]
  const serverEnvironment = new Module(guard); serverEnvironment.exports = {}; serverEnvironment.loaded = true; require.cache[guard] = serverEnvironment
  let root
  try {
    for (const name of ["window", "document", "navigator", "localStorage", "HTMLElement", "HTMLInputElement", "HTMLTextAreaElement", "SVGElement", "Element", "Node", "NodeFilter", "CustomEvent", "MutationObserver", "Event", "KeyboardEvent", "MouseEvent", "DOMRect"]) expose(name, name === "window" ? dom.window : dom.window[name])
    expose("self", dom.window)
    expose("FormData", dom.window.FormData)
    const createdUrls = new Set(), revokedUrls = new Set()
    dom.window.URL.createObjectURL = () => { const url = "blob:https://lumyn.invalid/" + createdUrls.size; createdUrls.add(url); return url }
    dom.window.URL.revokeObjectURL = url => revokedUrls.add(url)
    expose("getComputedStyle", dom.window.getComputedStyle.bind(dom.window)); expose("requestAnimationFrame", dom.window.requestAnimationFrame.bind(dom.window)); expose("cancelAnimationFrame", dom.window.cancelAnimationFrame.bind(dom.window)); expose("IS_REACT_ACT_ENVIRONMENT", true)
    expose("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} })
    dom.window.matchMedia = query => ({ matches: query.includes("dark") || query.includes("reduced-motion"), addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} })
    localStorage.setItem("theme", "dark")
    const { createRoot } = await import("react-dom/client")
    const { ThemeProvider } = require("next-themes")
    const { I18nProvider } = await import("../src/lib/i18n/context.tsx")
    const { AppRouterContext } = await import("next/dist/shared/lib/app-router-context.shared-runtime.js")
    const { ThemeSwitcher } = await import("../src/components/theme-toggle.tsx")
    const { PublicAccountContext } = await import("../src/components/public-account.tsx")
    const { SupportForm } = await import("../src/components/support-form.tsx")
    const { GlowDemo } = await import("../src/components/landing/landing-view.tsx")
    const router = { bfcacheId: "test", back() {}, forward() {}, refresh() {}, hmrRefresh() {}, push() {}, replace() {}, prefetch() {} }
    const account = { status: "signed-in", email: "person@example.com", user: null }
    function Frame({ children }) { return React.createElement(AppRouterContext.Provider, { value: router }, React.createElement(I18nProvider, { locale: "uk" }, React.createElement(ThemeProvider, { attribute: "class" }, React.createElement(PublicAccountContext.Provider, { value: account }, children)))) }
    root = createRoot(document.getElementById("root"))
    const render = async child => act(async () => root.render(React.createElement(Frame, null, child)))
    await render(React.createElement(ThemeSwitcher, { key: "about" }))
    const indicator = () => document.querySelector('[role="radiogroup"] > span[aria-hidden]')
    assert.equal(indicator().style.transform, "translateX(56px)")
    assert.ok(!indicator().classList.contains("transition-transform"))
    await act(async () => document.querySelectorAll('[role="radio"]')[1].click())
    assert.equal(indicator().style.transform, "translateX(28px)")
    assert.ok(indicator().classList.contains("transition-transform"))
    await render(React.createElement(ThemeSwitcher, { key: "privacy" }))
    assert.equal(indicator().style.transform, "translateX(28px)")
    assert.ok(!indicator().classList.contains("transition-transform"), "page remount has no travel animation")
    await render(React.createElement(SupportForm))
    const setValue = async (element, value) => act(async () => {
      const prototype = element instanceof dom.window.HTMLTextAreaElement ? dom.window.HTMLTextAreaElement.prototype : dom.window.HTMLInputElement.prototype
      Object.getOwnPropertyDescriptor(prototype, "value").set.call(element, value)
      element.dispatchEvent(new dom.window.Event("input", { bubbles: true }))
    })
    assert.equal(document.querySelector("form").noValidate, true, "browser validation bubbles are disabled")
    const emailField = document.querySelector('input[type="email"]')
    await setValue(emailField, "ozidenis003@")
    await act(async () => document.querySelector("form").requestSubmit())
    assert.ok(document.activeElement === emailField, "invalid submission focuses the first field")
    assert.equal(emailField.getAttribute("aria-invalid"), "true")
    assert.match(document.querySelector(".email-tooltip.show").textContent, /повну email-адресу/)
    assert.ok(document.getElementById(emailField.getAttribute("aria-describedby")), "field error is accessible")
    await act(async () => emailField.dispatchEvent(new dom.window.KeyboardEvent("keydown", { key: "Escape", bubbles: true })))
    assert.equal(document.querySelector(".email-tooltip.show"), null)
    await setValue(emailField, account.email)
    assert.equal(emailField.getAttribute("aria-invalid"), "false")
    await act(async () => document.querySelector("form").requestSubmit())
    const subjectField = document.querySelector('input[placeholder="Наприклад, не завантажується відео"]')
    assert.ok(document.activeElement === subjectField)
    assert.match(document.querySelector(".email-tooltip.show").textContent, /Додайте тему/)
    await setValue(document.querySelector('input[placeholder="Наприклад, не завантажується відео"]'), "Не працює відео")
    await setValue(document.querySelector("textarea"), "Відео не завантажується на моєму телефоні.")
    assert.equal(document.querySelector(".email-tooltip.show"), null)
    const upload = document.querySelector('input[type="file"]')
    const png = new dom.window.File([new Uint8Array([137,80,78,71,13,10,26,10,1])], "screen.png", { type: "image/png", lastModified: 1 })
    const audio = new dom.window.File(["RIFF0000WAVEdata"], "recording.wav", { type: "audio/wav", lastModified: 2 })
    const choose = async files => act(async () => { Object.defineProperty(upload, "files", { configurable: true, value: files }); upload.dispatchEvent(new dom.window.Event("change", { bubbles: true })) })
    await choose([png, audio])
    assert.equal(document.querySelectorAll('[aria-label="Вкладення до звернення"] li').length, 2)
    assert.ok(document.querySelector('img[alt="screen.png"]').src.startsWith("blob:"))
    assert.ok(document.querySelector('audio[aria-label="Прослухати recording.wav"]'))
    await act(async () => document.querySelector('[aria-label="Прибрати screen.png"]').click())
    await act(async () => new Promise(resolve => setTimeout(resolve, 30)))
    assert.equal(document.querySelectorAll('[aria-label="Вкладення до звернення"] li').length, 1)
    await choose([png])
    const pasted = new dom.window.File([new Uint8Array([137,80,78,71,13,10,26,10,2])], "pasted.png", { type: "image/png", lastModified: 3 })
    await act(async () => { const event = new dom.window.Event("paste", { bubbles: true, cancelable: true }); Object.defineProperty(event, "clipboardData", { value: { files: [pasted] } }); document.querySelector("textarea").dispatchEvent(event); assert.equal(event.defaultPrevented, true) })
    const video = new dom.window.File(["0000ftypisom0000"], "record.mp4", { type: "video/mp4", lastModified: 4 })
    await act(async () => { const event = new dom.window.Event("drop", { bubbles: true, cancelable: true }); Object.defineProperty(event, "dataTransfer", { value: { files: [video], types: ["Files"] } }); upload.parentElement.dispatchEvent(event) })
    assert.ok(document.querySelector('video[aria-label="Перегляд record.mp4"]'))
    await choose([new dom.window.File(["<svg/>"], "unsafe.svg", { type: "image/svg+xml" })])
    assert.equal(document.querySelectorAll('[aria-label="Вкладення до звернення"] li').length, 4, "paste/drop append files and invalid additions never discard them")
    assert.match(document.querySelector('[role="alert"]').textContent, /формат не підтримується/)
    const payloads = []
    let succeeds = false
    expose("fetch", async (_url, options) => { payloads.push({ ...Object.fromEntries(options.body), files: options.body.getAll("files") }); assert.equal(options.headers?.["X-Lumyn-Locale"], "uk", "the active locale is sent to the API"); assert.equal(options.headers?.["Content-Type"], undefined, "the browser generates the multipart boundary"); return Response.json(succeeds ? { ok: true, reference: "12345678" } : { error: "Спробуйте ще раз" }, { status: succeeds ? 200 : 503 }) })
    const submit = async () => act(async () => document.querySelector("form").dispatchEvent(new dom.window.Event("submit", { bubbles: true, cancelable: true })))
    await submit()
    assert.equal(document.querySelector("textarea").value, "Відео не завантажується на моєму телефоні.")
    assert.ok([...document.querySelectorAll('[role="alert"]')].some(element => element.textContent.includes("Спробуйте ще раз")))
    assert.equal(document.querySelectorAll('[aria-label="Вкладення до звернення"] li').length, 4, "failed send keeps attachments")
    succeeds = true
    await submit()
    assert.equal(payloads[0].requestId, payloads[1].requestId)
    assert.equal(payloads[1].email, account.email)
    assert.deepEqual(payloads[1].files.map(file => file.name), ["recording.wav", "screen.png", "pasted.png", "record.mp4"])
    assert.match(document.querySelector('[aria-live="polite"]').textContent, /Звернення надіслано/)
    assert.equal(revokedUrls.size, createdUrls.size, "all preview object URLs are released")
    await render(React.createElement(GlowDemo))
    const light = document.querySelector('button[aria-pressed]')
    await act(async () => light.click())
    assert.match(document.getElementById("root").textContent, /Постійний допис/)
    await act(async () => light.click())
    assert.match(document.getElementById("root").textContent, /Постійний допис/, "removing light cannot reverse permanent conversion")
    await act(async () => root.unmount()); root = null
  } finally {
    if (root) await act(async () => root.unmount())
    if (oldGuard) require.cache[guard] = oldGuard; else delete require.cache[guard]
    dom.window.close()
    for (const [name, descriptor] of previous) { if (descriptor) Object.defineProperty(globalThis, name, descriptor); else delete globalThis[name] }
  }
})

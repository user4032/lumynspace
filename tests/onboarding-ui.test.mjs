import test from "node:test"
import assert from "node:assert/strict"
import React, { act } from "react"
import Module from "node:module"
import { JSDOM } from "jsdom"

test("onboarding validates each step, keeps follow selections when going back and opens the feed", async () => {
  const dom = new JSDOM('<div id="root"></div>', { url: "https://lumyn.invalid/onboarding", pretendToBeVisual: true })
  const saved = new Map()
  const load = Module._load
  let root
  let submitted
  let destination
  try {
    for (const key of ["window", "self", "document", "navigator", "HTMLElement", "HTMLInputElement", "Element", "SVGElement", "Node", "MutationObserver", "FormData", "requestAnimationFrame", "cancelAnimationFrame", "getComputedStyle"] ) {
      saved.set(key, Object.getOwnPropertyDescriptor(globalThis, key))
      Object.defineProperty(globalThis, key, { configurable: true, writable: true, value: key === "window" ? dom.window : dom.window[key] })
    }
    saved.set("IS_REACT_ACT_ENVIRONMENT", Object.getOwnPropertyDescriptor(globalThis, "IS_REACT_ACT_ENVIRONMENT"))
    Object.defineProperty(globalThis, "IS_REACT_ACT_ENVIRONMENT", { configurable: true, writable: true, value: true })
    dom.window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })
    Module._load = function(request, parent, isMain) {
      const path = request.replaceAll("\\", "/")
      if (path.endsWith(".css")) return {}
      if (path.endsWith("/actions/viewer")) return {
        checkHandle: async () => ({ ok: true, data: { available: true } }),
        checkInviteCode: async () => ({ ok: true, data: { valid: true } }),
        getOnboardingStatus: async () => ({ ok: true, data: { onboarded: false, inviteRequired: true } }),
        completeOnboarding: async input => { submitted = input; return { ok: true } },
      }
      if (path.endsWith("/actions/social")) return { getSuggestedPeople: async () => ({ ok: true, data: [] }), toggleFollow: async () => ({ ok: true }) }
      return load.call(this, request, parent, isMain)
    }
    const { AppRouterContext } = await import("next/dist/shared/lib/app-router-context.shared-runtime.js")
    const { I18nProvider } = await import("../src/lib/i18n/context.tsx")
    const { TooltipProvider } = await import("../src/components/ui/tooltip.tsx")
    const { OnboardingView } = await import("../src/components/onboarding/onboarding-view.tsx")
    const { createRoot } = await import("react-dom/client")
    root = createRoot(document.getElementById("root"))
    await act(async () => root.render(React.createElement(AppRouterContext.Provider, { value: { replace: path => { destination = path }, refresh() {}, prefetch() {} } }, React.createElement(I18nProvider, { locale: "uk" }, React.createElement(TooltipProvider, null, React.createElement(OnboardingView))))))
    const pause = () => new Promise(resolve => setTimeout(resolve, 450))
    async function input(id, value) {
      await act(async () => {
        const element = document.getElementById(id)
        Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, "value").set.call(element, value)
        element.dispatchEvent(new dom.window.Event("input", { bubbles: true }))
      })
      await act(pause)
    }
    async function next() { await act(async () => document.querySelector('button[type="submit"]').click()); await act(pause) }
    assert.equal(document.querySelector('button[type="submit"]').disabled, true)
    await input("handle", "my_lumyn")
    await next()
    await input("year", String(new Date().getFullYear() - 15))
    assert.equal(document.querySelector('button[type="submit"]').disabled, true)
    await input("year", "2000"); await next()
    await input("code", "WRNGCODE")
    assert.equal(document.querySelector('button[type="submit"]').disabled, true)
    await input("code", "LUMN2026"); await next()
    await act(async () => [...document.querySelectorAll(".onboarding-accent")].find(button => button.textContent.includes("Корал")).click())
    await next()
    await act(async () => document.querySelector(".onboarding-person button").click())
    await act(async () => [...document.querySelectorAll("button")].find(button => button.textContent.trim() === "Назад").click()); await act(pause)
    await next()
    assert.equal(document.querySelector(".onboarding-person button").getAttribute("aria-pressed"), "true")
    await next()
    assert.deepEqual(submitted, { username: "my_lumyn", birthYear: 2000, inviteCode: "LUMN-2026", accentColor: "#ff6b4a" })
    assert.equal(destination, "/")
    await act(async () => root.unmount()); root = undefined
  } finally {
    if (root) await act(async () => root.unmount())
    Module._load = load
    for (const [key, descriptor] of saved) { if (descriptor) Object.defineProperty(globalThis, key, descriptor); else Reflect.deleteProperty(globalThis, key) }
    dom.window.close()
  }
})

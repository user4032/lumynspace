import test from "node:test"
import assert from "node:assert/strict"
import React, { act } from "react"
import { JSDOM } from "jsdom"

test("sidebar remembers desktop visibility and mobile dismissal releases focus and scroll", async () => {
  const dom = new JSDOM('<div id="root"></div>', { url: "https://lumyn.invalid", pretendToBeVisual: true })
  const previous = new Map()
  function expose(name, value) {
    previous.set(name, Object.getOwnPropertyDescriptor(globalThis, name))
    Object.defineProperty(globalThis, name, { configurable: true, writable: true, value })
  }
  let root
  try {
    for (const name of ["window", "document", "navigator", "HTMLElement", "HTMLInputElement", "Element", "Node", "NodeFilter", "CustomEvent", "MutationObserver", "Event", "KeyboardEvent"])
      expose(name, name === "window" ? dom.window : dom.window[name])
    expose("getComputedStyle", dom.window.getComputedStyle.bind(dom.window))
    expose("requestAnimationFrame", dom.window.requestAnimationFrame.bind(dom.window))
    expose("cancelAnimationFrame", dom.window.cancelAnimationFrame.bind(dom.window))
    expose("IS_REACT_ACT_ENVIRONMENT", true)
    const resizeListeners = new Set()
    const media = { matches: false, addEventListener: (_type, callback) => resizeListeners.add(callback), removeEventListener: (_type, callback) => resizeListeners.delete(callback) }
    dom.window.matchMedia = () => media

    const { SidebarProvider, SidebarToggle, SidebarPanel } = await import("../src/components/layout/sidebar-controls.tsx")
    const { createRoot } = await import("react-dom/client")
    function App() {
      return React.createElement(SidebarProvider, null,
        React.createElement(SidebarToggle, { openLabel: "Open menu", closeLabel: "Hide menu" }),
        React.createElement("button", { id: "page-action" }, "Page action"),
        React.createElement(SidebarPanel, { title: "Main navigation", closeLabel: "Hide menu" },
          React.createElement("a", { href: "#clips" }, "Clips")))
    }
    const settle = () => new Promise(resolve => setTimeout(resolve, 25))
    async function mount() {
      root = createRoot(document.getElementById("root"))
      await act(async () => { root.render(React.createElement(App)); await settle() })
    }
    await mount()
    const sidebar = () => document.getElementById("lumyn-sidebar")
    const desktopToggle = () => document.querySelector('[aria-controls="lumyn-sidebar"]')
    assert.equal(desktopToggle().getAttribute("aria-expanded"), "true")
    await act(async () => desktopToggle().click())
    assert.ok(sidebar().hasAttribute("inert"))
    assert.equal(sidebar().getAttribute("aria-hidden"), "true")
    await act(async () => root.unmount())
    await mount()
    assert.equal(desktopToggle().getAttribute("aria-expanded"), "false", "preference survives remount")
    await act(async () => desktopToggle().click())
    assert.ok(!sidebar().hasAttribute("inert"))

    const mobileToggle = () => document.querySelector('button[aria-haspopup="dialog"]')
    const modal = () => document.querySelector('[role="dialog"]')
    async function open() {
      await act(async () => { mobileToggle().focus(); mobileToggle().click(); await settle() })
      assert.ok(modal())
      assert.ok(modal().contains(document.activeElement), "focus moves into drawer")
      assert.equal(document.body.style.pointerEvents, "none", "background interactions are blocked")
    }
    async function assertDismissed(action, focusTarget = mobileToggle()) {
      await act(async () => { action(); await settle() })
      // FocusScope restores focus on a timer after React commits the unmount.
      await act(async () => { await settle() })
      assert.ok(modal() === null, "drawer closes")
      assert.notEqual(document.body.style.pointerEvents, "none")
      assert.ok(!document.body.hasAttribute("data-scroll-locked"))
      assert.ok(document.activeElement === focusTarget, "focus returns to visible menu trigger")
    }
    await open()
    await assertDismissed(() => document.activeElement.dispatchEvent(new dom.window.KeyboardEvent("keydown", { key: "Escape", bubbles: true })))
    await open()
    await assertDismissed(() => modal().querySelector("a").click())
    await open()
    await assertDismissed(() => modal().querySelector('button[aria-label="Hide menu"]').click())
    await open()
    await assertDismissed(() => { media.matches = true; resizeListeners.forEach(callback => callback()) }, desktopToggle())
    assert.equal(desktopToggle().getAttribute("aria-expanded"), "true", "mobile state does not overwrite desktop choice")
    await act(async () => root.unmount())
    root = null
    assert.equal(resizeListeners.size, 0)
  } finally {
    if (root) await act(async () => root.unmount())
    dom.window.close()
    for (const [name, descriptor] of previous) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor)
      else delete globalThis[name]
    }
  }
})

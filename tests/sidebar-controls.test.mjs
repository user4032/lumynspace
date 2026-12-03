import test from "node:test"
import assert from "node:assert/strict"
import React, { act } from "react"
import { JSDOM } from "jsdom"

test("sidebar hydrates hidden preferences without flashing, toggles reliably, and mobile dismissal releases focus and scroll", async () => {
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

    const { SidebarProvider, SidebarToggle, DesktopSidebarToggle, SidebarPanel } = await import("../src/components/layout/sidebar-controls.tsx")
    const { parseSidebarPreference, SIDEBAR_COOKIE, SIDEBAR_STORAGE_KEY } = await import("../src/lib/sidebar-preference.ts")
    const { renderToString } = await import("react-dom/server")
    const { createRoot, hydrateRoot } = await import("react-dom/client")
    function App({ initialOpen } = {}) {
      return React.createElement(SidebarProvider, { initialOpen },
        React.createElement("header", null, React.createElement(SidebarToggle, { openLabel: "Open menu", closeLabel: "Hide menu" })),
        React.createElement(DesktopSidebarToggle, { openLabel: "Open menu", closeLabel: "Hide menu" }),
        React.createElement("button", { id: "page-action" }, "Page action"),
        React.createElement(SidebarPanel, {
          title: "Main navigation",
          closeLabel: "Hide menu",
          mobileChildren: React.createElement("a", { href: "#clips" }, "Clips"),
          mobileFooter: React.createElement("a", { href: "#new" }, "New post"),
        }, React.createElement("a", { href: "#clips" }, "Clips")))
    }
    const settle = () => new Promise(resolve => setTimeout(resolve, 25))
    const sidebar = () => document.getElementById("lumyn-sidebar")
    const desktopToggle = () => document.querySelector('[aria-controls="lumyn-sidebar"]')
    for (const initialOpen of [false, undefined]) {
      dom.window.localStorage.setItem(SIDEBAR_STORAGE_KEY, initialOpen === false ? "true" : "false")
      document.cookie = `${SIDEBAR_COOKIE}=; Path=/; Max-Age=0`
      const container = document.getElementById("root")
      container.innerHTML = renderToString(React.createElement(App, { initialOpen }))
      assert.ok(sidebar().hasAttribute("inert"), "hidden preference never renders an open server panel")
      assert.equal(sidebar().getAttribute("aria-hidden"), "true")
      assert.equal(desktopToggle().getAttribute("aria-expanded"), "false")
      assert.equal(document.querySelector('header [aria-controls="lumyn-sidebar"]'), null, "desktop control sits outside the header")
      assert.equal(desktopToggle().style.left, "0px")
      assert.match(desktopToggle().querySelector("path").style.transform, /rotate\(-28deg\)/, "closed menu is represented by a right arrow")
      assert.equal(document.querySelector("[data-sidebar]").dataset.sidebar, "closed")
      const errors = []
      await act(async () => {
        root = hydrateRoot(container, React.createElement(App, { initialOpen }), { onRecoverableError: error => errors.push(error.message) })
        await settle()
      })
      assert.deepEqual(errors, [], "server and browser agree during hydration")
      assert.equal(desktopToggle().getAttribute("aria-expanded"), "false", "server cookie wins over stale storage; legacy closed preferences migrate")
      assert.ok(sidebar().hasAttribute("inert"))
      assert.equal(sidebar().getAttribute("aria-hidden"), "true")
      assert.equal(desktopToggle().disabled, false)
      await act(async () => desktopToggle().click())
      assert.equal(desktopToggle().getAttribute("aria-expanded"), "true", "the very first click reveals the previously hidden menu")
      assert.equal(desktopToggle().getAttribute("aria-label"), "Hide menu")
      assert.ok(sidebar().hasAttribute("inert"), "header menu mode keeps the desktop panel out of the tab order")
      assert.equal(desktopToggle().style.left, "calc(14rem - 14px)")
      assert.ok([...desktopToggle().querySelectorAll("path")].every(path => path.style.transform === "rotate(0deg)"), "open menu is represented by a straight line")
      assert.match(document.cookie, new RegExp(`${SIDEBAR_COOKIE}=true`))
      assert.equal(dom.window.localStorage.getItem(SIDEBAR_STORAGE_KEY), "true")
      await act(async () => { desktopToggle().click(); desktopToggle().click() })
      assert.equal(desktopToggle().getAttribute("aria-expanded"), "true", "rapid toggles do not reuse stale state")
      await act(async () => desktopToggle().click())
      const savedCookie = document.cookie.split("; ").find(value => value.startsWith(`${SIDEBAR_COOKIE}=`))?.split("=")[1]
      const savedOpen = parseSidebarPreference(savedCookie)
      assert.equal(savedOpen, false)
      const snapshot = new JSDOM(renderToString(React.createElement(App, { initialOpen: savedOpen })))
      assert.ok(snapshot.window.document.getElementById("lumyn-sidebar").hasAttribute("inert"), "the persisted cookie can render a hidden panel before JavaScript runs")
      snapshot.window.close()
      await act(async () => root.unmount()); root = null
    }
    dom.window.localStorage.removeItem(SIDEBAR_STORAGE_KEY)
    document.cookie = `${SIDEBAR_COOKIE}=; Path=/; Max-Age=0`
    async function mount() {
      root = createRoot(document.getElementById("root"))
      await act(async () => { root.render(React.createElement(App)); await settle() })
    }
    await mount()
    assert.equal(desktopToggle().getAttribute("aria-expanded"), "true")
    await act(async () => desktopToggle().click())
    assert.ok(sidebar().hasAttribute("inert"))
    assert.equal(sidebar().getAttribute("aria-hidden"), "true")
    await act(async () => root.unmount())
    await mount()
    assert.equal(desktopToggle().getAttribute("aria-expanded"), "false", "preference survives remount")
    await act(async () => desktopToggle().click())
    assert.ok(sidebar().hasAttribute("inert"), "menu mode keeps the desktop panel hidden even when the legacy toggle is expanded")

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

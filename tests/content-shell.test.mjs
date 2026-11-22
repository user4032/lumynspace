import test from "node:test"
import assert from "node:assert/strict"
import React, { act, Activity } from "react"
import { JSDOM } from "jsdom"

test("the active route restores the rail despite cached wide pages; focus help works with keyboard dismissal", async () => {
  const dom = new JSDOM('<div id="root"></div>', { url: "https://lumyn.invalid", pretendToBeVisual: true })
  const previous = new Map()
  const expose = (name, value) => {
    previous.set(name, Object.getOwnPropertyDescriptor(globalThis, name))
    Object.defineProperty(globalThis, name, { configurable: true, writable: true, value })
  }
  let root
  try {
    for (const name of ["window", "document", "navigator", "HTMLElement", "HTMLInputElement", "Element", "Node", "NodeFilter", "CustomEvent", "MutationObserver", "Event", "KeyboardEvent", "MouseEvent", "DOMRect"]) expose(name, name === "window" ? dom.window : dom.window[name])
    expose("getComputedStyle", dom.window.getComputedStyle.bind(dom.window))
    expose("self", dom.window)
    expose("requestAnimationFrame", dom.window.requestAnimationFrame.bind(dom.window))
    expose("cancelAnimationFrame", dom.window.cancelAnimationFrame.bind(dom.window))
    expose("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} })
    expose("IS_REACT_ACT_ENVIRONMENT", true)
    const { ContentShell } = await import("../src/components/layout/content-shell.tsx")
    const { FocusHelp } = await import("../src/components/focus-help.tsx")
    const { PathnameContext } = await import("next/dist/shared/lib/hooks-client-context.shared-runtime.js")
    const { createRoot } = await import("react-dom/client")
    root = createRoot(document.getElementById("root"))
    const render = async pathname => act(async () => root.render(
      React.createElement(PathnameContext.Provider, { value: pathname },
        React.createElement(ContentShell, { rail: React.createElement("aside", { id: "rail" }, "Recommendations") },
          ...["settings", "notifications", "messages"].map(route => React.createElement(Activity, { key: route, mode: pathname.split("/")[1] === route ? "visible" : "hidden" },
            React.createElement("div", { "data-layout": "wide" }, route))),
          React.createElement(FocusHelp)))))
    await render("/settings")
    const shell = document.querySelector("[data-wide]"), rail = document.getElementById("rail"), main = document.getElementById("content")
    assert.equal(shell.dataset.wide, "true")
    for (const [wideRoute, normalRoute] of [["/settings/privacy", "/"], ["/notifications", "/projects"], ["/messages/user-id", "/@builder"]]) {
      await render(wideRoute)
      assert.equal(shell.dataset.wide, "true", wideRoute)
      await render(normalRoute)
      assert.equal(shell.dataset.wide, "false", normalRoute + " restores normal layout without reload")
      assert.ok(document.querySelector('[data-layout="wide"]'), "cached wide-page DOM remains mounted")
      assert.ok(document.getElementById("rail") === rail, "the rail remains mounted across navigation")
      assert.ok(document.getElementById("content") === main, "the content container is preserved")
    }
    await render("/settings-news")
    assert.equal(shell.dataset.wide, "false", "similar route names do not hide the rail")
    const help = document.querySelector('[aria-label="Як працює режим фокуса?"]')
    assert.equal(help.hasAttribute("title"), false, "help uses a custom popover")
    await act(async () => { help.focus(); help.click() })
    const dialog = document.querySelector('[role="dialog"]')
    assert.ok(dialog)
    assert.equal(document.getElementById(dialog.getAttribute("aria-labelledby")).textContent, "Режим фокуса")
    assert.match(dialog.textContent, /лише вручну/)
    assert.match(dialog.textContent, /Сповіщення налаштовуються окремо/)
    assert.equal(help.getAttribute("aria-expanded"), "true")
    await act(async () => document.dispatchEvent(new dom.window.KeyboardEvent("keydown", { key: "Escape", bubbles: true })))
    await act(async () => new Promise(resolve => setTimeout(resolve, 30)))
    assert.equal(document.querySelector('[role="dialog"]'), null)
    assert.ok(document.activeElement === help, "closing help returns focus to its question-mark button")
    await act(async () => root.unmount()); root = null
  } finally {
    if (root) await act(async () => root.unmount())
    dom.window.close()
    for (const [name, descriptor] of previous) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor)
      else delete globalThis[name]
    }
  }
})

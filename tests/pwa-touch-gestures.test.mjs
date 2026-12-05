import test from "node:test"
import assert from "node:assert/strict"
import React, { act } from "react"
import { JSDOM } from "jsdom"
import { PwaTouchGestures } from "../src/components/pwa-touch-gestures.tsx"

test("installed touch app contains page bounce while preserving nested scrolling and photo gestures", async () => {
  const dom = new JSDOM('<div id="root"></div><div id="list" style="overflow-y:auto"><span id="item"></span></div><div data-viewer-photo></div>')
  const saved = new Map()
  let root
  try {
    const globals = { window: dom.window, document: dom.window.document, navigator: dom.window.navigator, Element: dom.window.Element, getComputedStyle: dom.window.getComputedStyle.bind(dom.window), IS_REACT_ACT_ENVIRONMENT: true }
    for (const [key, value] of Object.entries(globals)) {
      saved.set(key, Object.getOwnPropertyDescriptor(globalThis, key))
      Object.defineProperty(globalThis, key, { configurable: true, writable: true, value })
    }
    let installed = true
    dom.window.matchMedia = (() => ({ get matches() { return installed }, addEventListener() {}, removeEventListener() {} }))
    const page = document.documentElement
    Object.defineProperty(document, "scrollingElement", { value: page })
    Object.defineProperties(page, { scrollHeight: { value: 1200 }, clientHeight: { value: 600 } })
    const list = document.getElementById("list")
    Object.defineProperties(list, { scrollHeight: { value: 300 }, clientHeight: { value: 100 } })
    const { createRoot } = await import("react-dom/client")
    root = createRoot(document.getElementById("root"))
    await act(async () => root.render(React.createElement(PwaTouchGestures)))
    const drag = (target, from, to, count = 1) => {
      const send = (type, y) => {
        const event = new dom.window.Event(type, { bubbles: true, cancelable: true })
        Object.defineProperty(event, "touches", { value: Array.from({ length: count }, () => ({ clientY: y })) })
        target.dispatchEvent(event)
        return event.defaultPrevented
      }
      send("touchstart", from)
      return send("touchmove", to)
    }
    assert.equal(drag(page, 100, 150), true, "pulling past the page top is blocked")
    assert.equal(drag(page, 150, 100), false, "normal page scrolling works")
    page.scrollTop = 600
    assert.equal(drag(page, 150, 100), true, "pushing past the bottom is blocked")
    assert.equal(drag(document.getElementById("item"), 150, 100), false, "nested list can scroll even at the page boundary")
    list.scrollTop = 200
    assert.equal(drag(document.getElementById("item"), 150, 100), true, "exhausted list cannot pull the page past its boundary")
    page.scrollTop = 0
    assert.equal(drag(document.querySelector("[data-viewer-photo]"), 100, 150), false)
    assert.equal(drag(page, 100, 150, 2), false, "custom multi-touch gestures are untouched")
    installed = false
    assert.equal(drag(page, 100, 150), false, "regular browser behavior is preserved")
    await act(async () => root.unmount()); root = undefined
    assert.equal(page.hasAttribute("data-pwa-touch"), false)
    installed = true
    assert.equal(drag(page, 100, 150), false, "listeners are removed on unmount")
  } finally {
    if (root) await act(async () => root.unmount())
    for (const [key, descriptor] of saved) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor)
      else Reflect.deleteProperty(globalThis, key)
    }
    dom.window.close()
  }
})


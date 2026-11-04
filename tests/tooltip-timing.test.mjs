import test from "node:test"
import assert from "node:assert/strict"
import React, { act } from "react"
import { JSDOM } from "jsdom"

test("regular and button hints use the same hover delay, including consecutive hints; keyboard focus is immediate", async () => {
  const dom = new JSDOM('<div id="root"></div>', { url: "https://lumyn.invalid", pretendToBeVisual: true })
  const previous = new Map()
  const expose = (name, value) => {
    previous.set(name, Object.getOwnPropertyDescriptor(globalThis, name))
    Object.defineProperty(globalThis, name, { configurable: true, writable: true, value })
  }
  let root
  try {
    for (const name of ["window", "document", "navigator", "HTMLElement", "Element", "Node", "NodeFilter", "CustomEvent", "MutationObserver", "Event", "MouseEvent", "DOMRect"]) expose(name, name === "window" ? dom.window : dom.window[name])
    expose("getComputedStyle", dom.window.getComputedStyle.bind(dom.window))
    expose("requestAnimationFrame", dom.window.requestAnimationFrame.bind(dom.window))
    expose("cancelAnimationFrame", dom.window.cancelAnimationFrame.bind(dom.window))
    expose("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} })
    expose("IS_REACT_ACT_ENVIRONMENT", true)
    let now = 0, nextTimer = 0
    const timers = new Map()
    dom.window.setTimeout = (callback, delay = 0, ...args) => {
      const id = ++nextTimer
      timers.set(id, { at: now + delay, callback: () => callback(...args) })
      return id
    }
    dom.window.clearTimeout = id => timers.delete(id)
    const advance = async ms => act(async () => {
      const target = now + ms
      for (;;) {
        const ready = [...timers].filter(([, t]) => t.at <= target).sort((a, b) => a[1].at - b[1].at)[0]
        if (!ready) break
        const [id, timer] = ready
        timers.delete(id); now = timer.at; timer.callback()
      }
      now = target
    })
    const { TooltipProvider, Tooltip, TooltipTrigger, TooltipContent } = await import("../src/components/ui/tooltip.tsx")
    const { Button } = await import("../src/components/ui/button.tsx")
    const { createRoot } = await import("react-dom/client")
    const regular = id => React.createElement(Tooltip, { key: id },
      React.createElement(TooltipTrigger, { id }, id), React.createElement(TooltipContent, null, id + " hint"))
    root = createRoot(document.getElementById("root"))
    await act(async () => root.render(React.createElement(TooltipProvider, null,
      regular("first"), regular("second"), React.createElement(Button, { id: "button-hint", title: "Button hint" }, "Button"))))
    const pointer = async (element, type) => act(async () => {
      const event = new dom.window.MouseEvent(type, { bubbles: true, relatedTarget: document.body })
      Object.defineProperty(event, "pointerType", { value: "mouse" })
      element.dispatchEvent(event)
    })
    for (const id of ["first", "second", "button-hint", "first"]) {
      const trigger = document.getElementById(id)
      await pointer(trigger, "pointermove")
      assert.equal(trigger.dataset.state, "closed", id + " does not open immediately")
      await advance(299)
      assert.equal(trigger.dataset.state, "closed", id + " waits the full hover delay")
      await advance(1)
      assert.equal(trigger.dataset.state, "delayed-open", id + " opens at 300ms")
      assert.ok(document.querySelector('[role="tooltip"]'))
      await pointer(trigger, "pointerout")
      await act(async () => document.dispatchEvent(new dom.window.KeyboardEvent("keydown", { key: "Escape", bubbles: true })))
      assert.equal(trigger.dataset.state, "closed")
    }
    const keyboard = document.getElementById("second")
    await act(async () => keyboard.focus())
    assert.equal(keyboard.dataset.state, "instant-open", "keyboard users never wait for hover timing")
    assert.equal(document.getElementById("button-hint").hasAttribute("title"), false)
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

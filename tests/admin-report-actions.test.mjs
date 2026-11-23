import test from "node:test"
import assert from "node:assert/strict"
import React, { act } from "react"
import { JSDOM } from "jsdom"
import Module, { createRequire } from "node:module"

test("admin deletion asks before mutation, prevents duplicate calls and recovers from failures", async () => {
  const dom = new JSDOM('<div id="root"></div>', { url: "https://lumyn.invalid", pretendToBeVisual: true })
  const previous = new Map(), modules = new Map(), require = createRequire(import.meta.url)
  const expose = (name, value) => { previous.set(name, Object.getOwnPropertyDescriptor(globalThis, name)); Object.defineProperty(globalThis, name, { configurable: true, writable: true, value }) }
  const mock = (name, exports) => { const id = require.resolve(name); modules.set(id, require.cache[id]); const value = new Module(id); value.exports = exports; value.loaded = true; require.cache[id] = value }
  let root, calls = 0, refreshes = 0, finish, reject
  const errors = []
  try {
    for (const name of ["window", "document", "navigator", "HTMLElement", "HTMLInputElement", "Element", "Node", "NodeFilter", "CustomEvent", "MutationObserver", "Event", "KeyboardEvent"])
      expose(name, name === "window" ? dom.window : dom.window[name])
    expose("getComputedStyle", dom.window.getComputedStyle.bind(dom.window)); expose("IS_REACT_ACT_ENVIRONMENT", true)
    mock("next/navigation", { useRouter: () => ({ refresh: () => refreshes++ }) })
    mock("../src/lib/actions/admin.ts", { adminDeletePost: () => { calls++; return new Promise((resolve, fail) => { finish = resolve; reject = fail }) }, adminResolveReport: async () => ({ ok: true }) })
    const toast = () => {}; toast.error = value => errors.push(value); toast.success = () => {}
    mock("sonner", { toast })
    const { ReportActions } = await import("../src/components/admin/report-actions.tsx")
    const { ConfirmDialogProvider } = await import("../src/components/ui/confirm-dialog.tsx")
    const { createRoot } = await import("react-dom/client")
    root = createRoot(document.getElementById("root"))
    await act(async () => root.render(React.createElement(React.Fragment, null, React.createElement(ReportActions, { postId: "post", reportId: "report" }), React.createElement(ConfirmDialogProvider))))
    const settle = () => new Promise(resolve => setTimeout(resolve, 35))
    const trigger = () => [...document.querySelectorAll("#root button")].find(button => button.textContent === "Видалити допис")
    const action = label => [...document.querySelectorAll('[role="dialog"] button')].find(button => button.textContent === label)
    await act(async () => { trigger().click(); await settle() })
    assert.ok(document.querySelector('[role="dialog"]'), "confirmation renders without waiting for the action to finish")
    assert.equal(calls, 0)
    await act(async () => { action("Скасувати").click(); await settle() })
    assert.equal(calls, 0); assert.equal(trigger().disabled, false)
    await act(async () => { trigger().click(); await settle() })
    await act(async () => { action("Видалити").click(); await settle() })
    assert.equal(calls, 1); assert.equal(trigger().disabled, true)
    await act(async () => { trigger().click(); await settle() }); assert.equal(calls, 1)
    await act(async () => { finish({ ok: false, error: "Немає прав адміністратора" }); await settle() })
    assert.equal(errors.at(-1), "Немає прав адміністратора"); assert.equal(trigger().disabled, false)
    await act(async () => { trigger().click(); await settle(); action("Видалити").click(); await settle() })
    await act(async () => { reject(new Error("offline")); await settle() })
    assert.match(errors.at(-1), /Не вдалося/); assert.equal(trigger().disabled, false)
    await act(async () => { trigger().click(); await settle(); action("Видалити").click(); await settle() })
    await act(async () => { finish({ ok: true }); await settle() })
    assert.equal(refreshes, 1); assert.equal(trigger().disabled, false)
  } finally {
    if (root) await act(async () => root.unmount())
    dom.window.close()
    for (const [id, old] of modules) { if (old) require.cache[id] = old; else delete require.cache[id] }
    for (const [name, descriptor] of previous) { if (descriptor) Object.defineProperty(globalThis, name, descriptor); else delete globalThis[name] }
  }
})

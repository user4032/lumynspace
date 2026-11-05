import test from "node:test"
import assert from "node:assert/strict"
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import Module, { createRequire } from "node:module"
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime"
import { I18nProvider } from "../src/lib/i18n/context"

test("the actual chat renders separate date headings and restarts the sender at each new day", async () => {
  const require = createRequire(import.meta.url), guard = require.resolve("server-only"), previous = require.cache[guard]
  const stub = new Module(guard); stub.exports = {}; stub.loaded = true; require.cache[guard] = stub
  try {
    const { ChatThread } = await import("../src/components/chat/chat-thread")
    const { currentUser, users } = await import("../src/lib/mock-data")
    const user = users.find(person => person.id !== currentUser.id)!
    const router = { bfcacheId: "test", back() {}, forward() {}, refresh() {}, hmrRefresh() {}, push() {}, replace() {}, prefetch() {} }
    const messages = [
      { id: "one", senderId: user.id, content: "Позавчора", createdAt: "2026-10-06T12:00:00Z" },
      { id: "two", senderId: user.id, content: "Друге того дня", createdAt: "2026-10-06T12:01:00Z" },
      { id: "three", senderId: user.id, content: "Учора", createdAt: "2026-10-07T12:00:00Z" },
      { id: "four", senderId: user.id, content: "Зараз", createdAt: "2026-10-08T12:00:00Z" },
    ]
    const render = (items = messages) => renderToStaticMarkup(<AppRouterContext.Provider value={router}><I18nProvider locale="uk"><ChatThread conversation={{ id: "test-thread", user, unread: 0, messages: items }} /></I18nProvider></AppRouterContext.Provider>)
    const html = render()
    assert.equal((html.match(/dateTime="2026-10-06"/g) ?? []).length, 1)
    assert.equal((html.match(/dateTime="2026-10-07"/g) ?? []).length, 1)
    assert.equal((html.match(/dateTime="2026-10-08"/g) ?? []).length, 1)
    assert.ok(html.includes(">6 жовтня</time>"))
    assert.ok(html.includes(">Вчора</time>"))
    assert.ok(html.includes(">Сьогодні</time>"))
    assert.equal((html.match(/class="mb-0.5 px-1 text-xs font-medium text-muted-foreground"/g) ?? []).length, 3)
    assert.ok(!render([]).includes("Сьогодні</time>"))
  } finally { if (previous) require.cache[guard] = previous; else delete require.cache[guard] }
})

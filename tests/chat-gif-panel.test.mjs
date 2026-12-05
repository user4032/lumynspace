import test from "node:test"
import assert from "node:assert/strict"
import React, { act } from "react"
import { JSDOM } from "jsdom"

test("GIF catalog supports search, persisted favorites and adding the selected animation", async () => {
  const dom = new JSDOM('<div id="root"></div>', { url: "https://lumyn.invalid" })
  const saved = new Map()
  const originalFetch = globalThis.fetch
  const originalKey = process.env.NEXT_PUBLIC_GIPHY_API_KEY
  let root
  try {
    for (const [key, value] of Object.entries({ window: dom.window, document: dom.window.document, navigator: dom.window.navigator, localStorage: dom.window.localStorage, IS_REACT_ACT_ENVIRONMENT: true })) {
      saved.set(key, Object.getOwnPropertyDescriptor(globalThis, key))
      Object.defineProperty(globalThis, key, { configurable: true, writable: true, value })
    }
    process.env.NEXT_PUBLIC_GIPHY_API_KEY = "test-key"
    const searches = []
    globalThis.fetch = async url => {
      const request = new URL(url)
      if (request.hostname === "api.giphy.com") {
        searches.push(request)
        return Response.json({ data: [{ id: "Cat123", title: "Cat GIF", images: { original: { url: "https://media.giphy.com/media/Cat123/giphy.gif", width: "200", height: "140" }, fixed_width: { url: "https://media.giphy.com/media/Cat123/200w.gif" } } }], pagination: { offset: 0, count: 1, total_count: 1 } })
      }
      return new Response(new Uint8Array([71, 73, 70, 56, 57, 97, 1]))
    }
    const { ChatGifPanel } = await import("../src/components/chat/chat-gif-panel.tsx")
    const { createRoot } = await import("react-dom/client")
    const selected = []
    const mount = async () => {
      root = createRoot(document.getElementById("root"))
      await act(async () => root.render(React.createElement(ChatGifPanel, { onPick: file => selected.push(file), onUpload() {} })))
      await act(async () => { await new Promise(resolve => setTimeout(resolve, 50)) })
    }
    await mount()
    assert.equal(document.querySelectorAll("img").length, 1)
    assert.equal(searches[0].pathname, "/v1/gifs/trending")
    await act(async () => document.querySelector('[aria-label="Зберегти GIF в Обрані"]').click())
    assert.equal(document.querySelector('[aria-label="Прибрати з Обраних"]').getAttribute("aria-pressed"), "true")
    await act(async () => root.unmount()); root = undefined
    await mount()
    const favorites = [...document.querySelectorAll("button")].find(button => button.textContent.startsWith("Обрані"))
    assert.match(favorites.textContent, /1/)
    await act(async () => favorites.click())
    assert.equal(document.querySelectorAll("img").length, 1)
    await act(async () => document.querySelector('[aria-label="Додати Cat GIF"]').click())
    assert.equal(selected[0]?.type, "image/gif")
    assert.equal(selected[0]?.name, "giphy-Cat123.gif")
    await act(async () => document.querySelector('[aria-label="Прибрати з Обраних"]').click())
    assert.equal(document.querySelectorAll("img").length, 0)
    await act(async () => root.unmount()); root = undefined
  } finally {
    if (root) await act(async () => root.unmount())
    globalThis.fetch = originalFetch
    if (originalKey === undefined) delete process.env.NEXT_PUBLIC_GIPHY_API_KEY
    else process.env.NEXT_PUBLIC_GIPHY_API_KEY = originalKey
    for (const [key, descriptor] of saved) { if (descriptor) Object.defineProperty(globalThis, key, descriptor); else Reflect.deleteProperty(globalThis, key) }
    dom.window.close()
  }
})

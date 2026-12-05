import test from "node:test"
import assert from "node:assert/strict"
import React, { act } from "react"
import { JSDOM } from "jsdom"

test("attached and received music show embedded artwork; the mini player retains it when leaving the chat", async () => {
  const dom = new JSDOM('<div id="root"></div>', { url: "https://lumyn.invalid/messages/test" })
  const saved = new Map()
  let root
  const originalFetch = globalThis.fetch
  const revoke = URL.revokeObjectURL
  const revoked = []
  try {
    for (const [key, value] of Object.entries({ window: dom.window, document: dom.window.document, navigator: dom.window.navigator, Element: dom.window.Element, IS_REACT_ACT_ENVIRONMENT: true })) {
      saved.set(key, Object.getOwnPropertyDescriptor(globalThis, key))
      Object.defineProperty(globalThis, key, { configurable: true, writable: true, value })
    }
    dom.window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} })
    for (const method of ["pause", "load"]) dom.window.HTMLMediaElement.prototype[method] = () => {}
    dom.window.HTMLMediaElement.prototype.play = () => Promise.resolve()
    URL.revokeObjectURL = url => { revoked.push(url); revoke(url) }
    const frame = (id, data) => { const header = Buffer.alloc(10); header.write(id); header.writeUInt32BE(data.length, 4); return Buffer.concat([header, data]) }
    const frames = Buffer.concat([
      frame("TIT2", Buffer.concat([Buffer.from([3]), Buffer.from("Embedded song")])),
      frame("TPE1", Buffer.concat([Buffer.from([3]), Buffer.from("Embedded artist")])),
      frame("APIC", Buffer.concat([Buffer.from([0]), Buffer.from("image/png\0"), Buffer.from([3, 0]), Buffer.from("89504e470d0a1a0a", "hex")])),
    ])
    const bytes = Buffer.concat([Buffer.from([73, 68, 51, 3, 0, 0, 0, 0, (frames.length >> 7) & 127, frames.length & 127]), frames])
    const file = new File([bytes], "fallback.mp3", { type: "audio/mpeg" })
    let resolveAudio
    globalThis.fetch = () => new Promise(resolve => { resolveAudio = resolve })
    const { AppRouterContext } = await import("next/dist/shared/lib/app-router-context.shared-runtime.js")
    const { I18nProvider } = await import("../src/lib/i18n/context.tsx")
    const { AudioPlaybackProvider, useAudioPlayback } = await import("../src/components/audio-playback.tsx")
    const { AudioFileCard, AudioFilePreview } = await import("../src/components/audio-file-card.tsx")
    const { createRoot } = await import("react-dom/client")
    let playback
    function Probe() { playback = useAudioPlayback(); return null }
    function App({ show = true }) {
      return React.createElement(AppRouterContext.Provider, { value: { refresh() {} } },
        React.createElement(I18nProvider, { locale: "uk" }, React.createElement(AudioPlaybackProvider, null,
          React.createElement(Probe), show && React.createElement(React.Fragment, null,
            React.createElement("div", { id: "preview" }, React.createElement(AudioFilePreview, { blob: file, name: file.name })),
            React.createElement(AudioFileCard, { src: "https://lumyn.invalid/song.mp3", name: file.name, trackId: "test-song" })))))
    }
    root = createRoot(document.getElementById("root"))
    await act(async () => root.render(React.createElement(App)))
    await act(async () => document.querySelector("[data-audio-card] button").click())
    assert.equal(playback.state.track.title, "fallback")
    await act(async () => { resolveAudio(new Response(bytes, { headers: { "content-type": "audio/mpeg" } })); await new Promise(resolve => setTimeout(resolve, 600)) })
    assert.ok(document.querySelector("#preview img")?.src.startsWith("blob:"), "attachment preview extracts the embedded cover")
    assert.equal(document.querySelector("[data-audio-card] p")?.textContent, "Embedded song")
    assert.match(document.querySelector("[data-audio-card]").textContent, /Embedded artist/)
    const cover = document.querySelector("[data-audio-card] img").src
    assert.equal(playback.state.track.cover, cover, "already playing audio receives the metadata when it finishes loading")
    await act(async () => root.render(React.createElement(App, { show: false })))
    assert.equal(playback.state.track.cover, cover)
    assert.equal(revoked.includes(cover), false, "leaving the message does not invalidate the mini player cover")
    await act(async () => playback.stop())
    assert.equal(revoked.includes(cover), true, "stopping playback releases the cover")
    await act(async () => root.unmount()); root = undefined
  } finally {
    if (root) await act(async () => root.unmount())
    globalThis.fetch = originalFetch
    URL.revokeObjectURL = revoke
    for (const [key, descriptor] of saved) { if (descriptor) Object.defineProperty(globalThis, key, descriptor); else Reflect.deleteProperty(globalThis, key) }
    dom.window.close()
  }
})

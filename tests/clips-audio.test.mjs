import test from "node:test"
import assert from "node:assert/strict"
import React, { act, useState } from "react"
import { JSDOM } from "jsdom"
import { ClipAudioControls, ClipMedia } from "../src/components/clips/clip-media.tsx"

test("clip sound and volume survive switching videos, and hidden clips stop", async () => {
  const previous = { window: globalThis.window, document: globalThis.document, observer: globalThis.IntersectionObserver, navigator: Object.getOwnPropertyDescriptor(globalThis, "navigator"), act: globalThis.IS_REACT_ACT_ENVIRONMENT }
  const dom = new JSDOM('<div id="root"></div>', { url: "https://lumyn.invalid" })
  let root
  try {
    globalThis.window = dom.window
    globalThis.document = dom.window.document
    Object.defineProperty(globalThis, "navigator", { configurable: true, value: dom.window.navigator })
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    const observers = []
    globalThis.IntersectionObserver = class {
      constructor(callback) { this.callback = callback; observers.push(this) }
      observe(target) { this.target = target }
      disconnect() { this.disconnected = true }
      visible(value) { this.callback([{ target: this.target, isIntersecting: value, intersectionRatio: value ? 1 : 0 }]) }
    }
    const plays = new Map(), pauses = new Map()
    dom.window.HTMLMediaElement.prototype.play = function () { plays.set(this, (plays.get(this) ?? 0) + 1); return Promise.resolve() }
    dom.window.HTMLMediaElement.prototype.pause = function () { pauses.set(this, (pauses.get(this) ?? 0) + 1) }
    function Feed({ autoplay = true }) {
      const [audio, setAudio] = useState({ muted: true, volume: 1 })
      return React.createElement(React.Fragment, null,
        React.createElement(ClipAudioControls, { audio, onChange: setAudio }),
        ...["one.mp4", "two.mp4"].map(src => React.createElement(ClipMedia, { key: src, src, preload: "metadata", audio,autoplay })))
    }
    const { createRoot } = await import("react-dom/client")
    root = createRoot(document.getElementById("root"))
    await act(async () => root.render(React.createElement(Feed)))
    const videos = [...document.querySelectorAll("video:not([aria-hidden])")]
    const button = document.querySelector("button")
    assert.ok(videos.every(video => video.muted))
    await act(async () => button.click())
    assert.ok(videos.every(video => !video.muted))
    const range = document.querySelector('input[type="range"]')
    await act(async () => {
      Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, "value").set.call(range, "0.35")
      range.dispatchEvent(new dom.window.Event("input", { bubbles: true }))
      range.dispatchEvent(new dom.window.Event("change", { bubbles: true }))
    })
    assert.ok(videos.every(video => video.volume === 0.35 && !video.muted))
    await act(async () => { observers[0].visible(true); observers[0].visible(false); observers[1].visible(true) })
    assert.ok(pauses.get(videos[0]) > 0)
    assert.ok(plays.get(videos[1]) > 0)
    assert.equal(videos[1].volume, 0.35)
    assert.equal(videos[1].muted, false)
    await act(async () => button.click())
    assert.ok(videos.every(video => video.muted))
    await act(async () => button.click())
    assert.ok(videos.every(video => video.volume === 0.35 && !video.muted))
    assert.ok([...document.querySelectorAll("video[aria-hidden]")].every(video => video.muted))
    const playCount=[...plays.values()].reduce((a,b)=>a+b,0)
    await act(async () => root.render(React.createElement(Feed,{autoplay:false})))
    await act(async () => observers.slice(-2).forEach(observer=>observer.visible(true)))
    assert.equal([...plays.values()].reduce((a,b)=>a+b,0),playCount,"turning off autoplay does not restart visible clips")
    assert.ok(videos.every(video=>video.controls),"manual playback retains native controls")
    await act(async () => root.unmount())
    root = null
    assert.ok(observers.every(observer => observer.disconnected))
    assert.ok(videos.every(video => pauses.get(video) > 0))
  } finally {
    if (root) await act(async () => root.unmount())
    dom.window.close()
    globalThis.window = previous.window
    globalThis.document = previous.document
    globalThis.IntersectionObserver = previous.observer
    if (previous.navigator) Object.defineProperty(globalThis, "navigator", previous.navigator)
    else delete globalThis.navigator
    globalThis.IS_REACT_ACT_ENVIRONMENT = previous.act
  }
})

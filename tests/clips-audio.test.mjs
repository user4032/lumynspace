import test from "node:test"
import assert from "node:assert/strict"
import React, { act, useState } from "react"
import { JSDOM } from "jsdom"
import { ClipAudioControls, ClipMedia, ClipSeekBar } from "../src/components/clips/clip-media.tsx"

function TestClipFooter({ controls }) {
  return React.createElement("div", { "data-profile-footer": true },
    React.createElement("span", null, "@author"),
    React.createElement(ClipSeekBar, { controls }))
}

test("clip sound and volume survive switching videos, and hidden clips stop", async () => {
  const previous = { window: globalThis.window, document: globalThis.document, observer: globalThis.IntersectionObserver, navigator: Object.getOwnPropertyDescriptor(globalThis, "navigator"), act: globalThis.IS_REACT_ACT_ENVIRONMENT, raf: globalThis.requestAnimationFrame, caf: globalThis.cancelAnimationFrame }
  const dom = new JSDOM('<div id="root"></div>', { url: "https://lumyn.invalid" })
  let root
  try {
    globalThis.window = dom.window
    globalThis.document = dom.window.document
    Object.defineProperty(globalThis, "navigator", { configurable: true, value: dom.window.navigator })
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    const frames = []
    globalThis.requestAnimationFrame = callback => { frames.push(callback); return frames.length }
    globalThis.cancelAnimationFrame = () => {}
    const observers = []
    globalThis.IntersectionObserver = class {
      constructor(callback) { this.callback = callback; observers.push(this) }
      observe(target) { this.target = target }
      disconnect() { this.disconnected = true }
      visible(value) { this.callback([{ target: this.target, isIntersecting: value, intersectionRatio: value ? 1 : 0 }]) }
    }
    const plays = new Map(), pauses = new Map(), mediaState = new WeakMap()
    Object.defineProperty(dom.window.HTMLMediaElement.prototype, "paused", {
      configurable: true,
      get() { return mediaState.get(this) !== true },
    })
    dom.window.HTMLMediaElement.prototype.play = function () {
      mediaState.set(this, true)
      plays.set(this, (plays.get(this) ?? 0) + 1)
      this.dispatchEvent(new dom.window.Event("play"))
      return Promise.resolve()
    }
    dom.window.HTMLMediaElement.prototype.pause = function () {
      mediaState.set(this, false)
      pauses.set(this, (pauses.get(this) ?? 0) + 1)
      this.dispatchEvent(new dom.window.Event("pause"))
    }
    function Feed({ autoplay = true }) {
      const [audio, setAudio] = useState({ muted: true, volume: 1 })
      return React.createElement(React.Fragment, null,
        React.createElement(ClipAudioControls, { audio, onChange: setAudio }),
        ...["one.mp4", "two.mp4"].map(src => React.createElement(ClipMedia, {
          key: src,
          src,
          preload: "metadata",
          audio,
          autoplay,
          footerData: null,
          renderFooter: TestClipFooter,
        })))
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

    const backgrounds = [...document.querySelectorAll("video[aria-hidden]")]
    await act(async () => videos[1].click())
    assert.equal(videos[1].paused, true)
    assert.equal(backgrounds[1].paused, true, "blur pauses with the foreground clip")
    await act(async () => videos[1].click())
    assert.equal(backgrounds[1].paused, false, "blur resumes with the foreground clip")
    assert.ok(frames.length > 0, "progress follows a smooth animation frame loop")

    Object.defineProperty(videos[1], "duration", { configurable: true, value: 10 })
    await act(async () => videos[1].dispatchEvent(new dom.window.Event("loadedmetadata")))
    const bar = [...document.querySelectorAll('[role="slider"]')][1]
    assert.ok(bar.closest("[data-profile-footer]"), "scrubber is rendered with the profile footer")
    assert.equal(bar.getAttribute("aria-valuetext"), "0:00 / 0:10", "scrubber shows current time and duration")
    bar.getBoundingClientRect = () => ({ left: 0, width: 100, top: 0, height: 12, right: 100, bottom: 12 })
    await act(async () => bar.dispatchEvent(new dom.window.MouseEvent("pointerdown", { bubbles: true, clientX: 75 })))
    assert.ok(Math.abs(videos[1].currentTime - 7.5) < 0.01, "clip scrub seeks the foreground video")
    assert.ok(Math.abs(backgrounds[1].currentTime - 7.5) < 0.01, "blur follows clip seeking")
    assert.equal(bar.getAttribute("aria-valuetext"), "0:07 / 0:10", "time display updates after seeking")
    Object.defineProperty(videos[1], "duration", { configurable: true, value: 11 })
    await act(async () => {
      videos[1].dispatchEvent(new dom.window.Event("durationchange"))
      videos[1].currentTime = 5.5
      videos[1].dispatchEvent(new dom.window.Event("timeupdate"))
    })
    assert.equal(bar.lastElementChild.style.left, "50%", "thumb follows playback at half duration")
    assert.equal(bar.lastElementChild.previousElementSibling.style.width, "50%")
    await act(async () => bar.dispatchEvent(new dom.window.KeyboardEvent("keydown", { bubbles: true, key: "End" })))
    assert.equal(videos[1].currentTime, 11)
    assert.equal(bar.lastElementChild.style.left, "100%")

    Object.defineProperty(videos[1], "duration", { configurable: true, value: Infinity })
    Object.defineProperty(videos[1], "seekable", { configurable: true, value: { length: 1, start: () => 0, end: () => 20 } })
    await act(async () => videos[1].dispatchEvent(new dom.window.Event("progress")))
    assert.match(bar.getAttribute("aria-valuetext"), /\/ 0:20$/, "seekable range supplies missing container duration")
    const finger = (type, clientX) => {
      const event = new dom.window.MouseEvent(type, { bubbles: true, clientX, buttons: 0 })
      Object.defineProperty(event, "pointerId", { value: 5 })
      return event
    }
    await act(async () => {
      bar.dispatchEvent(finger("pointercancel", 75))
      bar.dispatchEvent(finger("pointerdown", 10))
      bar.dispatchEvent(finger("pointermove", 55))
    })
    assert.equal(videos[1].currentTime, 11, "touch drag stays active without a mouse-button mask")
    await act(async () => bar.dispatchEvent(finger("pointerup", 80)))
    assert.equal(videos[1].currentTime, 16, "the final touch point is applied")

    const realFetch = globalThis.fetch
    try {
      let requests = 0
      globalThis.fetch = async () => { requests++; return new Response("fixture video", { headers: { "content-type": "video/mp4" } }) }
      Object.defineProperty(videos[1], "duration", { configurable: true, value: 20 })
      Object.defineProperty(videos[1], "readyState", { configurable: true, value: 2 })
      Object.defineProperty(videos[1], "seekable", { configurable: true, value: { length: 1, start: () => 0, end: () => 3 } })
      await act(async () => bar.dispatchEvent(new dom.window.KeyboardEvent("keydown", { bubbles: true, key: "End" })))
      assert.equal(requests, 1, "unseekable network media is only downloaded on a seek request")
      assert.match(videos[1].src, /^blob:/)
      await act(async () => videos[1].dispatchEvent(new dom.window.Event("loadedmetadata")))
      assert.equal(videos[1].currentTime, 20, "the requested position is applied after the local copy loads")
    } finally {
      globalThis.fetch = realFetch
    }

    await act(async () => button.click())
    assert.ok(videos.every(video => video.muted))
    await act(async () => button.click())
    assert.ok(videos.every(video => video.volume === 0.35 && !video.muted))
    assert.ok([...document.querySelectorAll("video[aria-hidden]")].every(video => video.muted))
    const playCount=[...plays.values()].reduce((a,b)=>a+b,0)
    await act(async () => root.render(React.createElement(Feed,{autoplay:false})))
    await act(async () => observers.slice(-2).forEach(observer=>observer.visible(true)))
    assert.equal([...plays.values()].reduce((a,b)=>a+b,0),playCount,"turning off autoplay does not restart visible clips")
    assert.ok(videos.every(video=>!video.controls),"clips use the profile-aligned custom controls without autoplay")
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
    globalThis.requestAnimationFrame = previous.raf
    globalThis.cancelAnimationFrame = previous.caf
    if (previous.navigator) Object.defineProperty(globalThis, "navigator", previous.navigator)
    else delete globalThis.navigator
    globalThis.IS_REACT_ACT_ENVIRONMENT = previous.act
  }
})

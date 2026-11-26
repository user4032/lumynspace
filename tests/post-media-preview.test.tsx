import test from "node:test"
import assert from "node:assert/strict"
import React from "react"
import { readFile } from "node:fs/promises"
import { renderToStaticMarkup } from "react-dom/server"
import { ImageResponse } from "next/og"
import { postPreviewMedia, shareMediaPath } from "../src/lib/post-preview-media"
import { ShareMediaCard } from "../src/components/share-media-card"
import { EmojiText } from "../src/components/emoji-text"
import { shareCardPlainText, shareCardText } from "../src/lib/share-card-text"
import type { ShareCard } from "../src/lib/share-card"
import Module, { createRequire } from "node:module"

test("media previews preserve order and counts, and server media fetching stays in project storage", () => {
  const path = "10000000-0000-4000-8000-000000000001/photo.png", project = "https://test.supabase.co", url = `${project}/storage/v1/object/public/post-media/${path}`
  assert.equal(shareMediaPath(url, project), path)
  assert.equal(shareMediaPath(`/api/media/post-media/${path}`, project), path)
  for (const unsafe of [url.replace("test.supabase.co", "evil.test"), url.replace("https:", "http:"), url + "?token=unsafe", url.replace("photo.png", "../secret"), "http://127.0.0.1/private", "data:image/png;base64,x"]) assert.equal(shareMediaPath(unsafe, project), null)
  assert.deepEqual(postPreviewMedia([{ type: "video", url: "clip.mp4", poster: "poster.png" }, { type: "image", url: "photo.png" }]), { kind: "video", url: "clip.mp4", poster: "poster.png", count: 2 })
  assert.equal(postPreviewMedia([{ type: "code", lang: "js", code: "1" }]), null)
})

test("post image banners render the actual image in both link and story dimensions", async () => {
  const image = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl2nV8AAAAASUVORK5CYII="
  const card: ShareCard = { name: "Олена", handle: "olena", text: "Показую роботу", accent: "#aaa", fg: "#000", glow: false, permanent: true, lifeLabel: "", life: 1, lights: 3, replies: 1, reposts: 0, views: 4, avatar: null, verified: false, site: "lumyn.space", media: { image, kind: "image", count: 2 } }
  const markup = renderToStaticMarkup(<ShareMediaCard card={card} story={false}/>)
  assert.ok(markup.includes(image)); assert.ok(markup.includes("+1"))
  assert.ok(markup.includes("3 світла")); assert.ok(markup.includes("1 відповідь"))
  assert.ok(markup.includes("0 репостів")); assert.ok(markup.includes("4 перегляди"))
  const font = await readFile(new URL("../assets/fonts/Geist-Regular.ttf", import.meta.url))
  for (const [width, height, story] of [[1200, 630, false], [1080, 1350, true]] as const) {
    const response = new ImageResponse(<ShareMediaCard card={card} story={story}/>, { width, height, fonts: [{ name: "Geist", data: font, weight: 400 }] })
    const png = Buffer.from(await response.arrayBuffer())
    assert.equal(png.readUInt32BE(16), width); assert.equal(png.readUInt32BE(20), height)
  }
})

test("text-only posts use the same share layout and include their view count", async () => {
  const require = createRequire(import.meta.url), guard = require.resolve("server-only"), previous = require.cache[guard]
  const stub = new Module(guard)
  stub.exports = {}
  stub.loaded = true
  require.cache[guard] = stub
  try {
    const { ShareCardView } = await import("../src/lib/share-card")
    const card: ShareCard = { name: "Олена", handle: "olena", text: "Простий текст допису", accent: "#aaa", fg: "#000", glow: false, permanent: true, lifeLabel: "", life: 1, lights: 2, replies: 0, reposts: 1, views: 7, avatar: null, verified: false, site: "lumyn.space", media: null }
    const markup = renderToStaticMarkup(<ShareCardView card={card}/>)
    assert.ok(markup.includes("Простий текст допису"))
    assert.ok(markup.includes("2 світла")); assert.ok(markup.includes("0 відповідей"))
    assert.ok(markup.includes("1 репост")); assert.ok(markup.includes("7 переглядів"))
    assert.ok(!markup.includes("radial-gradient"))
    const font = await readFile(new URL("../assets/fonts/Geist-Regular.ttf", import.meta.url))
    const response = new ImageResponse(<ShareCardView card={card}/>, { width: 1200, height: 630, fonts: [{ name: "Geist", data: font, weight: 400 }] })
    const png = Buffer.from(await response.arrayBuffer())
    assert.equal(png.readUInt32BE(16), 1200); assert.equal(png.readUInt32BE(20), 630)
  } finally {
    if (previous) require.cache[guard] = previous
    else delete require.cache[guard]
  }
})

test("emoji-only posts keep their emoji and never claim a missing attachment", () => {
  assert.equal(shareCardPlainText("🫜"), "🫜")
  assert.equal(shareCardText("🫜", false, false), "🫜")
  assert.equal(shareCardText("", false, false), "Допис")
  assert.equal(shareCardText("", true, false), "Допис із вкладенням")
  assert.equal(shareCardText("", true, true), "Допис із відео")
})

test("share cards render current emoji and give avatar-less authors the usual gradient", () => {
  const card: ShareCard = { name: "zherebd17", handle: "zherebd17", text: "🫜", accent: "#aaa", fg: "#000", glow: false, permanent: true, lifeLabel: "", life: 1, lights: 0, replies: 0, reposts: 0, views: 0, avatar: null, verified: false, site: "lumyn.space", media: null }
  const markup = renderToStaticMarkup(<ShareMediaCard card={card} story={false}/>)
  assert.match(markup, /jdecked\/twemoji@16\.0\.1\/assets\/svg\/1fadc\.svg/)
  assert.match(markup, /linear-gradient\(135deg, #aaa, #111114\)/)
  assert.doesNotMatch(markup, /Допис із вкладенням|Фото в дописі/)
  assert.match(renderToStaticMarkup(<EmojiText text="🫜" size={40}/>), /width="40"/)
})

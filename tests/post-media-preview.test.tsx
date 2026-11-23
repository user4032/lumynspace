import test from "node:test"
import assert from "node:assert/strict"
import React from "react"
import { readFile } from "node:fs/promises"
import { renderToStaticMarkup } from "react-dom/server"
import { ImageResponse } from "next/og"
import { postPreviewMedia, shareMediaPath } from "../src/lib/post-preview-media"
import { ShareMediaCard } from "../src/components/share-media-card"
import type { ShareCard } from "../src/lib/share-card"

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
  const card: ShareCard = { name: "Олена", handle: "olena", text: "Показую роботу", accent: "#aaa", fg: "#000", glow: false, permanent: true, lifeLabel: "", life: 1, lights: "3", replies: "1", reposts: "0", views: "4", avatar: null, verified: false, site: "lumyn.space", media: { image, kind: "image", count: 2 } }
  const markup = renderToStaticMarkup(<ShareMediaCard card={card} story={false}/>)
  assert.ok(markup.includes(image)); assert.ok(markup.includes("+1"))
  const font = await readFile(new URL("../assets/fonts/Geist-Regular.ttf", import.meta.url))
  for (const [width, height, story] of [[1200, 630, false], [1080, 1350, true]] as const) {
    const response = new ImageResponse(<ShareMediaCard card={card} story={story}/>, { width, height, fonts: [{ name: "Geist", data: font, weight: 400 }] })
    const png = Buffer.from(await response.arrayBuffer())
    assert.equal(png.readUInt32BE(16), width); assert.equal(png.readUInt32BE(20), height)
  }
})

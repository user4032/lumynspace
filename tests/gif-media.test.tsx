import assert from "node:assert/strict"
import test from "node:test"
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { gifMime, normalizeGifFile } from "../src/lib/gif-media"
import { collectChatFiles, chatPreviewKind } from "../src/lib/chat-attachment-picker"
import { PostImage } from "../src/components/feed/post-image"

test("GIF files with missing MIME stay images and retain their original bytes", async () => {
  const bytes = new Uint8Array([71, 73, 70, 56, 57, 97])
  const file = new File([bytes], "reaction.GIF", { lastModified: 123 })
  const normalized = normalizeGifFile(file)
  assert.equal(normalized.type, "image/gif")
  assert.equal(normalized.lastModified, 123)
  assert.deepEqual(new Uint8Array(await normalized.arrayBuffer()), bytes)
  const [attachment] = collectChatFiles([file], 0)
  assert.equal(attachment.type, "image/gif")
  assert.equal(chatPreviewKind(attachment.type), "image")
  assert.equal(attachment.blob, file)
  assert.equal(gifMime("application/pdf", "fake.gif"), undefined)
})

test("animated post GIFs bypass image optimization including signed URLs", () => {
  for (const src of ["/mock/reaction.gif", "https://example.com/reaction.GIF?token=example"]) {
    const html = renderToStaticMarkup(<PostImage src={src} width={40} height={40} />)
    assert.doesNotMatch(html, /\/_next\/image/)
    assert.match(html, /reaction\.(gif|GIF)/)
  }
})

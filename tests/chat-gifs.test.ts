import assert from "node:assert/strict"
import test from "node:test"
import { downloadChatGif, gifFavoritesKey, giphyUrl, isLocalGif, parseChatGif, readGifFavorites } from "../src/lib/chat-gifs"

const gif = { id: "Ab12", title: "Cat", preview: "https://media2.giphy.com/media/Ab12/200w.gif", url: "https://media2.giphy.com/media/Ab12/giphy.gif", width: 200, height: 140 }

test("saved GIF metadata accepts only consistent local identities and never turns them into remote fetches", async () => {
  const id = `local-${"a".repeat(64)}`
  const local = { ...gif, id, url: `lumyn-gif:${id}`, preview: `lumyn-gif:${id}`, origins: ["chat:first", "post:first"] }
  assert.deepEqual(parseChatGif(local), local)
  assert.equal(isLocalGif(local), true)
  assert.equal(parseChatGif({ ...local, preview: "javascript:alert(1)" }), undefined)
  assert.equal(parseChatGif({ ...local, id: "local-invalid" }), undefined)
  await assert.rejects(downloadChatGif(local), /Некоректне посилання/)
})

test("GIF favorites are account scoped, bounded, deduplicated and reject unexpected URLs", () => {
  assert.notEqual(gifFavoritesKey("one"), gifFavoritesKey("two"))
  assert.equal(giphyUrl("https://giphy.com.attacker.example/gif"), false)
  assert.equal(giphyUrl("http://media.giphy.com/gif"), false)
  assert.equal(giphyUrl("https://user:pass@media.giphy.com/gif"), false)
  assert.equal(parseChatGif({ ...gif, id: "../unsafe" }), undefined)
  assert.deepEqual(readGifFavorites(JSON.stringify([gif, gif, { ...gif, url: "javascript:alert(1)" }])), [gif])
  assert.deepEqual(readGifFavorites("broken"), [])
  assert.equal(readGifFavorites(JSON.stringify(Array.from({ length: 110 }, (_, i) => ({ ...gif, id: `gif${i}` })))).length, 100)
})

test("selected GIPHY animation becomes an actual GIF upload, not a remote message link", async () => {
  const original = globalThis.fetch
  const bytes = new Uint8Array([71, 73, 70, 56, 57, 97, 1, 2, 3])
  try {
    globalThis.fetch = (async () => new Response(bytes)) as typeof fetch
    const file = await downloadChatGif(gif)
    assert.equal(file.name, "giphy-Ab12.gif")
    assert.equal(file.type, "image/gif")
    assert.deepEqual(new Uint8Array(await file.arrayBuffer()), bytes)
    globalThis.fetch = (async () => new Response("<html>unexpected</html>")) as typeof fetch
    await assert.rejects(downloadChatGif(gif), /не GIF/)
    globalThis.fetch = (async () => new Response(bytes, { headers: { "content-length": String(26 * 1024 * 1024) } })) as typeof fetch
    await assert.rejects(downloadChatGif(gif), /25 МБ/)
  } finally { globalThis.fetch = original }
})

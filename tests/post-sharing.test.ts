import test from "node:test"
import assert from "node:assert/strict"
import { firstPostUrl, postIdFromUrl } from "../src/lib/link-embeds"
import { textForEmbeds } from "../src/lib/article-markdown"

test("chat post previews accept only canonical Lumyn posts and never embed hidden or executable text", () => {
  const id = "11111111-2222-4333-8444-555555555555", url = `https://lumyn.space/post/${id}`
  assert.equal(postIdFromUrl(url), id)
  assert.equal(firstPostUrl(`Дивись: ${url}.`), url)
  for (const bad of [url.replace("lumyn.space", "lumyn.space.evil.test"), url.replace("https:", "http:"), url.replace("lumyn.space", "user@lumyn.space"), url.replace("lumyn.space", "lumyn.space:8080"), "javascript:alert(1)"]) assert.equal(postIdFromUrl(bad), null)
  assert.equal(firstPostUrl(textForEmbeds(`||${url}||`)), null)
  assert.equal(firstPostUrl(textForEmbeds(`\`${url}\``)), null)
})

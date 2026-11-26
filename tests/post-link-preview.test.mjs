import test from "node:test"
import assert from "node:assert/strict"
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import Module, { createRequire } from "node:module"

const LINKED_ID = "11111111-2222-4333-8444-555555555555"
const SELF_ID = "22222222-3333-4444-8555-666666666666"

function plainPost(id = SELF_ID, content = `Дивись https://lumyn.space/post/${LINKED_ID}.`) {
  return {
    id,
    author: null,
    content,
    media: [],
    poll: null,
    quote: null,
    createdAt: "2026-11-26T10:00:00.000Z",
    lights: 0,
    lit: false,
    replies: 0,
    reposts: 0,
    reposted: false,
    mode: "permanent",
    audience: "public",
  }
}

test("post link detection accepts canonical and relative Lumyn post links", async () => {
  const { firstPostLinkId, plainPostLinkPreviewId, postIdFromReference } = await import("../src/lib/link-embeds.ts")
  assert.equal(postIdFromReference(`https://lumyn.space/post/${LINKED_ID}`), LINKED_ID)
  assert.equal(postIdFromReference(`https://www.lumyn.space/post/${LINKED_ID}`), LINKED_ID)
  assert.equal(postIdFromReference(`/post/${LINKED_ID}`), LINKED_ID)
  assert.equal(postIdFromReference(`/post/${LINKED_ID}?from=feed`), LINKED_ID)
  assert.equal(postIdFromReference(`https://example.com/post/${LINKED_ID}`), null)
  assert.equal(firstPostLinkId(`Дивись https://lumyn.space/post/${LINKED_ID}.`), LINKED_ID)
  assert.equal(firstPostLinkId(`Дивись [пост](/post/${LINKED_ID})`), LINKED_ID)
  assert.equal(firstPostLinkId(`/post/${LINKED_ID}?from=feed`), LINKED_ID)
  assert.equal(firstPostLinkId(`/post/${LINKED_ID} і https://lumyn.space/post/${SELF_ID}`), LINKED_ID)
  assert.equal(firstPostLinkId(`https://lumyn.space/post/${SELF_ID} і /post/${LINKED_ID}`), SELF_ID)
  assert.equal(firstPostLinkId("https://example.com/photo.png"), null)

  const source = { content: plainPost().content, media: [], poll: null, quote: null, project: null, buildContext: null }
  assert.equal(plainPostLinkPreviewId({ ...source, id: SELF_ID }), LINKED_ID)
  assert.equal(plainPostLinkPreviewId({ ...source, id: LINKED_ID }), null, "self-links do not preview themselves")
  assert.equal(plainPostLinkPreviewId({ ...source, id: SELF_ID, media: [{}] }), null)
  assert.equal(plainPostLinkPreviewId({ ...source, id: SELF_ID, poll: {} }), null)
  assert.equal(plainPostLinkPreviewId({ ...source, id: SELF_ID, quote: {} }), null)
  assert.equal(plainPostLinkPreviewId({ ...source, id: SELF_ID, project: {} }), null)
  assert.equal(plainPostLinkPreviewId({ ...source, id: SELF_ID, buildContext: {} }), null)
})

test("link preview card uses the current share image in a media-like frame", async () => {
  const { AppRouterContext } = await import("next/dist/shared/lib/app-router-context.shared-runtime.js")
  const { I18nProvider } = await import("../src/lib/i18n/context.tsx")
  const { PostLinkPreviewCard } = await import("../src/components/feed/post-link-preview-card.tsx")
  const router = { bfcacheId: "test", back() {}, forward() {}, refresh() {}, hmrRefresh() {}, push() {}, replace() {}, prefetch() {} }
  const html = renderToStaticMarkup(
    React.createElement(
      AppRouterContext.Provider,
      { value: router },
      React.createElement(I18nProvider, { locale: "uk" }, React.createElement(PostLinkPreviewCard, { id: LINKED_ID })),
    ),
  )
  assert.match(html, /data-post-link-preview="true"/)
  assert.match(html, new RegExp(`href="/post/${LINKED_ID}"`))
  assert.match(html, new RegExp(`src="/api/og\\?id=${LINKED_ID}&amp;v=3"`))
  assert.match(html, /rounded-xl border bg-muted/)
  assert.match(html, /Прев’ю посилання/)
  assert.match(html, /Посилання/)
})

test("feed and detail posts render the preview only for plain text posts", async () => {
  const require = createRequire(import.meta.url), guard = require.resolve("server-only"), previous = require.cache[guard]
  const stub = new Module(guard)
  stub.exports = {}
  stub.loaded = true
  require.cache[guard] = stub
  try {
    const { AppRouterContext } = await import("next/dist/shared/lib/app-router-context.shared-runtime.js")
    const { SearchParamsContext } = await import("next/dist/shared/lib/hooks-client-context.shared-runtime.js")
    const { I18nProvider } = await import("../src/lib/i18n/context.tsx")
    const { TooltipProvider } = await import("../src/components/ui/tooltip.tsx")
    const { currentUser } = await import("../src/lib/mock-data.ts")
    const { PostCard } = await import("../src/components/feed/post-card.tsx")
    const { PostDetail } = await import("../src/components/feed/post-detail.tsx")
    const router = { bfcacheId: "test", back() {}, forward() {}, refresh() {}, hmrRefresh() {}, push() {}, replace() {}, prefetch() {} }
    const frame = (child) =>
      React.createElement(
        AppRouterContext.Provider,
        { value: router },
        React.createElement(
          SearchParamsContext.Provider,
          { value: new URLSearchParams() },
          React.createElement(I18nProvider, { locale: "uk" }, React.createElement(TooltipProvider, null, child)),
        ),
      )

    const renderCard = (post) => renderToStaticMarkup(frame(React.createElement(PostCard, { post: { ...post, author: currentUser } })))
    const renderDetail = (post) => renderToStaticMarkup(frame(React.createElement(PostDetail, { post: { ...post, author: currentUser }, replies: [], guest: true })))
    const post = plainPost()

    assert.match(renderCard(post), /data-post-link-preview="true"/)
    assert.match(renderDetail(post), /data-post-link-preview="true"/)
    assert.doesNotMatch(renderCard({ ...post, content: `https://lumyn.space/post/${SELF_ID}` }), /data-post-link-preview/)
    assert.doesNotMatch(renderCard({ ...post, media: [{}] }), /data-post-link-preview/)
    assert.doesNotMatch(renderCard({ ...post, poll: { options: ["так", "ні"], votes: [0, 0] } }), /data-post-link-preview/)
    assert.doesNotMatch(renderCard({ ...post, quote: { ...plainPost(SELF_ID, ""), author: currentUser } }), /data-post-link-preview/)
    assert.doesNotMatch(renderDetail({ ...post, media: [{}] }), /data-post-link-preview/)
  } finally {
    if (previous) require.cache[guard] = previous
    else delete require.cache[guard]
  }
})

test("link preview labels exist in every selectable locale and Finnish falls back", async () => {
  const { messages } = await import("../src/lib/i18n/messages.ts")
  const { translate } = await import("../src/lib/i18n/translate.ts")
  for (const locale of ["uk", "en", "ru"]) {
    assert.ok(messages[locale]["post.linkPreview"]?.length)
    assert.ok(messages[locale]["post.linkLabel"]?.length)
  }
  assert.equal(translate("fi", "post.linkPreview"), messages.en["post.linkPreview"])
  assert.equal(translate("fi", "post.linkLabel"), messages.en["post.linkLabel"])
})

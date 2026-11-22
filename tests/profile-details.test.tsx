import test from "node:test"
import assert from "node:assert/strict"
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { profileWebsite } from "../src/lib/profile-details"
import { TopFour } from "../src/components/profile/profile-widgets"
import type { User } from "../src/types"

test("profile websites accept HTTP(S) and bare domains but reject active schemes, credentials and oversized links", () => {
  assert.equal(profileWebsite(" example.com/me "), "https://example.com/me")
  assert.equal(profileWebsite("https://example.com/"), "https://example.com/")
  assert.equal(profileWebsite("http://example.com/"), "http://example.com/")
  assert.equal(profileWebsite("  "), "")
  for (const value of ["javascript:alert(1)", "data:text/html,evil", "ftp://example.com", "https://user:secret@example.com", "https://", "not a website", `https://example.com/${"a".repeat(120)}`]) assert.equal(profileWebsite(value), null, value)
})

test("the top-friends heading counts resolved unique profiles rather than the maximum", () => {
  const people = ["one", "two", "three"].map(id => ({ id, username: id, name: id, bio: "", status: "", joinedAt: "2026-01-01", followers: 0, following: 0, postsCount: 0 } satisfies User))
  const html = renderToStaticMarkup(<TopFour ids={["one", "missing", "two", "three", "one"]} pool={people} />)
  assert.match(html, /Топ-3/)
  assert.doesNotMatch(html, />04<|Топ-4/)
  assert.equal((html.match(/href="\/one"/g) ?? []).length, 1)
  assert.equal(renderToStaticMarkup(<TopFour ids={["missing"]} pool={people} />), "")
})

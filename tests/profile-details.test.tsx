import test from "node:test"
import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { profileWebsite } from "../src/lib/profile-details"
import { TopFour } from "../src/components/profile/profile-widgets"
import { MusicNowCard } from "../src/components/profile/music-now-card"
import { formatElapsed } from "../src/components/profile/lastfm-now"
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
  assert.match(html, /profile-widget-card profile-top-card/)
  assert.match(html, /Топ-3/)
  assert.doesNotMatch(html, />04<|Топ-4/)
  assert.equal((html.match(/href="\/one"/g) ?? []).length, 1)
  assert.equal(renderToStaticMarkup(<TopFour ids={["missing"]} pool={people} />), "")
})

test("the music card keeps track progress and time without a play-count streak", () => {
  assert.equal(formatElapsed(65), "1:05")
  assert.equal(formatElapsed(3661), "1:01:01")
  const html = renderToStaticMarkup(
    <MusicNowCard
      title="Нічне місто"
      artist="Lumyn FM"
      time="1:05 / 3:23"
      progress={32}
      progressLabel="Прогрес треку"
    />
  )
  assert.match(html, /profile-widget-card music-now-card/)
  assert.match(html, /music-now-time[\s\S]*1:05 \/ 3:23/)
  assert.match(html, /role="progressbar"/)
  assert.match(html, /width:32%/)
  assert.match(html, /music-now-pulse/)
  assert.doesNotMatch(html, /music-now-plays|Прослухано|\d+×|Відколи трек з'явився у профілі|Зараз грає · Last\.fm/)
})

test("the music link stretches its card to the same grid row height as top friends", async () => {
  const css = await readFile(new URL("../src/app/music-now.css", import.meta.url), "utf8")
  assert.match(css, /\.profile-widget-card\s*\{[^}]*height:\s*100%/)
  assert.match(css, /\.music-now-link\s*\{[^}]*height:\s*100%/)
})

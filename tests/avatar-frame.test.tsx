import test from "node:test"
import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { UserAvatar } from "../src/components/user-avatar"
import type { User } from "../src/types"

const user = {
  username: "olena",
  name: "Олена",
  avatarUrl: null,
  online: true,
} satisfies Pick<User, "username" | "name" | "avatarUrl" | "online">

function cssBlock(css: string, selector: RegExp) {
  const match = css.match(new RegExp(`${selector.source}\\s*\\{([\\s\\S]*?)\\}`, "m"))
  assert.ok(match, String(selector))
  return match[match.length - 1]
}

test("the avatar frame carries the caller's accent as inline CSS variables", () => {
  const framed = renderToStaticMarkup(
    <UserAvatar user={user} size="lg" frame="light" frameExpiresAt="2099-01-01" accentColor="#ff3d81" showOnline />,
  )
  assert.match(framed, /class="avatar-frame shrink-0 frame-light"/)
  assert.match(framed, /style="--accent-user:#ff3d81;--accent-user-fg:#000000"/)

  const plain = renderToStaticMarkup(<UserAvatar user={user} size="lg" frame="light" frameExpiresAt="2099-01-01" />)
  assert.doesNotMatch(plain, /--accent-user/)

  const unframed = renderToStaticMarkup(<UserAvatar user={user} accentColor="#3b8eff" />)
  assert.match(unframed, /--accent-user:#3b8eff/)
  assert.doesNotMatch(unframed, /avatar-frame/)
})

test("gradient frames fill half the ring with the accent and leave a themed track on the other half", async () => {
  const css = await readFile(new URL("../src/app/globals.css", import.meta.url), "utf8")

  for (const selector of [/^(:root,\s*\.light)/m, /^\.dark\b/m]) {
    const theme = cssBlock(css, selector)
    assert.match(theme, /--frame-track:\s*color-mix\(/)
    assert.match(theme, /--frame-track-strong:\s*color-mix\(/)
  }

  for (const frame of ["light", "glow", "aurora", "star"]) {
    const rule = cssBlock(css, new RegExp(`^\\.frame-${frame}\\b`))
    assert.match(rule, /conic-gradient\(/)
    assert.match(rule, /var\(--accent-user, var\(--brand\)\)/)
    assert.match(rule, /color-mix\(in oklab, var\(--accent-user/)
    assert.match(rule, /180deg,\s*var\(--frame-track\)/)
    assert.match(rule, /var\(--frame-track-strong\) 270deg/)
  }

  // The ring mask and image-based frames stay untouched.
  assert.match(cssBlock(css, /^\.avatar-frame::before\b/), /radial-gradient\(farthest-side/)
  for (const frame of ["hw-pumpkin", "hw-ghost", "hw-witch", "venom", "claws", "evil"]) {
    assert.match(css, new RegExp(`\\.frame-${frame}::after\\s*\\{[^}]*background-image:\\s*url\\("/frames/`))
  }
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)\s*\{[\s\S]*?\.avatar-frame::before,\s*\.frame-star::after\s*\{\s*animation:\s*none/)
})

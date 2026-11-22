import test from "node:test"
import assert from "node:assert/strict"
import { readProfileTheme, profileThemeFromWidgets, profileThemeVars } from "../src/lib/profile-theme"
import { ACCENTS, accentForeground } from "../src/lib/accent"

test("profile themes whitelist two hex colors, ignore malformed metadata and leave the default theme untouched", () => {
  const theme = { primary: "#AA22FF", secondary: "#001122", unknown: "ignored" }
  assert.deepEqual(readProfileTheme(theme), { primary: "#aa22ff", secondary: "#001122" })
  assert.deepEqual(profileThemeFromWidgets({ profile_theme: theme, top4: ["friend"] }), readProfileTheme(theme))
  for (const value of [null, [], "#abc", { primary: "red", secondary: "#112233" }, { primary: "#123456;background:url(evil)", secondary: "#112233" }]) {
    assert.equal(readProfileTheme(value), null)
    assert.deepEqual(profileThemeVars(value), {})
  }
  assert.equal(profileThemeVars(theme).color, "#f5f5f5")
})
test("custom accent foregrounds remain readable across the full palette and midtone colors", () => {
  const luminance = (hex: string) => {
    const channels = [1, 3, 5].map(offset => parseInt(hex.slice(offset, offset + 2), 16) / 255).map(c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
    return channels[0] * .2126 + channels[1] * .7152 + channels[2] * .0722
  }
  for (const color of [...ACCENTS.map(accent => accent.value), "#777777", "#ffffff", "#000000", "#808000"]) {
    const a = luminance(color), b = luminance(accentForeground(color))
    assert.ok((Math.max(a, b) + .05) / (Math.min(a, b) + .05) >= 4.5, color)
  }
})

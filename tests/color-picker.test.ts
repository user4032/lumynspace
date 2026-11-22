import test from "node:test"
import assert from "node:assert/strict"
import { hexToHsv, hsvToHex, normalizeHex } from "../src/lib/color-picker"

test("the custom picker preserves every sampled RGB color, including black, white and grey", () => {
  for (let r = 0; r <= 255; r += 17) for (let g = 0; g <= 255; g += 17) for (let b = 0; b <= 255; b += 17) {
    const hex = "#" + [r, g, b].map(channel => channel.toString(16).padStart(2, "0")).join("")
    assert.equal(hsvToHex(hexToHsv(hex)), hex)
  }
  assert.equal(hsvToHex({ h: 360, s: 1, v: 1 }), "#ff0000")
  assert.equal(hsvToHex({ h: 210, s: 0, v: .5 }), "#808080")
})
test("HEX input normalizes pasted colors and rejects partial or unsafe input", () => {
  assert.equal(normalizeHex(" AA22FF "), "#aa22ff")
  for (const value of ["#abc", "#ff0000;", "red", "#1234567", "url(evil)"]) assert.equal(normalizeHex(value), null)
  assert.equal(hsvToHex({ h: NaN, s: Infinity, v: -1 }), "#000000")
})

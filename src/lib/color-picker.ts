export type HsvColor = { h: number; s: number; v: number }
const clamp = (value: number, max: number) => Number.isFinite(value) ? Math.max(0, Math.min(max, value)) : 0
export function normalizeHex(value: string): string | null {
  const hex = value.trim().replace(/^#/, "")
  return /^[a-f0-9]{6}$/i.test(hex) ? `#${hex.toLowerCase()}` : null
}
export function hexToHsv(value: string): HsvColor {
  const hex = normalizeHex(value) ?? "#000000"
  const [r, g, b] = [1, 3, 5].map(offset => parseInt(hex.slice(offset, offset + 2), 16) / 255)
  const max = Math.max(r, g, b), min = Math.min(r, g, b), delta = max - min
  const hue = delta === 0 ? 0 : max === r ? ((g - b) / delta) % 6 : max === g ? (b - r) / delta + 2 : (r - g) / delta + 4
  return { h: (hue * 60 + 360) % 360, s: max === 0 ? 0 : delta / max, v: max }
}
export function hsvToHex(color: HsvColor): string {
  const h = clamp(color.h, 360) / 60, s = clamp(color.s, 1), v = clamp(color.v, 1)
  const c = v * s, x = c * (1 - Math.abs(h % 2 - 1)), m = v - c
  const [r, g, b] = h < 1 ? [c, x, 0] : h < 2 ? [x, c, 0] : h < 3 ? [0, c, x] : h < 4 ? [0, x, c] : h < 5 ? [x, 0, c] : [c, 0, x]
  return "#" + [r, g, b].map(channel => Math.round((channel + m) * 255).toString(16).padStart(2, "0")).join("")
}

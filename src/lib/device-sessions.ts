export type DeviceSession = { id: string; user_agent: string; created_at: string; last_seen_at: string; is_current: boolean }
export type BrowserKind = "lumyn" | "chrome" | "edge" | "firefox" | "safari" | "opera" | "samsung" | "other"
export function describeDevice(agent: string) {
  const ua = agent.slice(0, 512)
  const browser: BrowserKind = /LumynDesktop\//i.test(ua) ? "lumyn" : /Edg(?:e|A|iOS)?\//i.test(ua) ? "edge" : /(?:OPR|Opera|OPiOS)\//i.test(ua) ? "opera" : /SamsungBrowser\//i.test(ua) ? "samsung" : /(?:Firefox|FxiOS)\//i.test(ua) ? "firefox" : /(?:Chrome|CriOS)\//i.test(ua) ? "chrome" : /Safari\//i.test(ua) ? "safari" : "other"
  const browserName = {lumyn:"Lumyn для Windows",chrome:"Chrome",edge:"Edge",firefox:"Firefox",safari:"Safari",opera:"Opera",samsung:"Samsung Internet",other:"Браузер"}[browser]
  const tablet = /iPad|Tablet/i.test(ua) || /Macintosh.*Mobile/i.test(ua) || /Android/i.test(ua) && !/Mobile/i.test(ua)
  const phone = !tablet && /iPhone|Android|Windows Phone|Mobile/i.test(ua)
  const tv = /SmartTV|Smart-TV|HbbTV|Tizen|WebOS|CrKey/i.test(ua)
  const os = /iPhone|iPad|Macintosh.*Mobile/i.test(ua) ? "iOS" : /Android/i.test(ua) ? "Android" : /Windows/i.test(ua) ? "Windows" : /Macintosh|Mac OS/i.test(ua) ? "macOS" : /Linux|X11/i.test(ua) ? "Linux" : "Інша система"
  return { browser, browserName, os, kind: tv ? "tv" : tablet ? "tablet" : phone ? "phone" : /Windows|Macintosh|Linux|X11/i.test(ua) ? "computer" : "other", label: /iPhone/i.test(ua) ? "iPhone" : tablet && /iPad|Macintosh/i.test(ua) ? "iPad" : tv ? "Телевізор" : phone ? "Смартфон" : tablet ? "Планшет" : /Windows|Macintosh|Linux|X11/i.test(ua) ? "Комп’ютер" : "Пристрій" }
}
export function sessionRevoked(error: { message?: string } | null | undefined) { return Boolean(error?.message?.includes("session_revoked")) }

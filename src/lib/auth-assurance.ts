export type Assurance = { currentLevel: string | null; nextLevel: string | null }

/** Unknown/failed assurance is never treated as a successful second factor. */
export function assuranceDecision(data: Assurance | null, error: unknown): "allowed" | "mfa" | "error" {
  if (error || !data || !["aal1", "aal2"].includes(data.currentLevel ?? "") || !["aal1", "aal2"].includes(data.nextLevel ?? "")) return "error"
  return data.nextLevel === "aal2" && data.currentLevel !== "aal2" ? "mfa" : "allowed"
}

export function safeReturnPath(value: string | null | undefined, fallback = "/") {
  if (!value || !value.startsWith("/") || value.startsWith("//") || /[\\\u0000-\u001f\u007f]/.test(value)) return fallback
  try {
    const decoded = decodeURIComponent(value.split(/[?#]/, 1)[0])
    if (decoded.startsWith("//") || decoded.includes("\\")) return fallback
    const url = new URL(value, "https://lumyn.invalid")
    return url.origin === "https://lumyn.invalid" ? url.pathname + url.search + url.hash : fallback
  } catch { return fallback }
}

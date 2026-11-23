const KEY = "lumyn:mobile-brand-intro:v1"

export function claimMobileBrandIntro(storage: Pick<Storage, "getItem" | "setItem">): boolean {
  try {
    if (storage.getItem(KEY) === "shown") return false
    storage.setItem(KEY, "shown")
    return true
  } catch { return false }
}

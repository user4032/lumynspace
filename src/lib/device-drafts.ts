const PREFIX = "lumyn:draft:v1:"
const MAX_AGE = 30 * 24 * 60 * 60 * 1000
export const DEVICE_DRAFTS_CHANGED = "lumyn:device-drafts-changed"
function changed() { if (typeof window !== "undefined") window.dispatchEvent(new window.Event(DEVICE_DRAFTS_CHANGED)) }

export type DeviceDraft<T> = { version: 1; savedAt: number; baseline: string | null; value: T }
type DraftStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">

export function draftKey(owner: string, scope: string) {
  return `${PREFIX}${encodeURIComponent(owner)}:${encodeURIComponent(scope)}`
}

export function readDeviceDraft<T>(storage: DraftStorage, owner: string, scope: string, valid: (value: unknown) => value is T, now = Date.now()): DeviceDraft<T> | null {
  try {
    const raw = storage.getItem(draftKey(owner, scope))
    if (!raw) return null
    const draft = JSON.parse(raw)
    if (draft.version !== 1 || !Number.isFinite(draft.savedAt) || draft.savedAt > now + 60000 || now - draft.savedAt > MAX_AGE || !(draft.baseline === null || typeof draft.baseline === "string") || !valid(draft.value)) return null
    return draft
  } catch { return null }
}

export function writeDeviceDraft<T>(storage: DraftStorage, owner: string, scope: string, value: T, baseline: string | null): boolean {
  if (!owner) return false
  try {
    storage.setItem(draftKey(owner, scope), JSON.stringify({ version: 1, savedAt: Date.now(), baseline, value }))
    changed()
    return true
  } catch { return false }
}

export function removeDeviceDraft(storage: DraftStorage, owner: string, scope: string) {
  try { storage.removeItem(draftKey(owner, scope)); changed() } catch {}
}

export function removeDeviceDraftIfUnchanged<T>(storage: DraftStorage, owner: string, scope: string, expected: T): boolean {
  try {
    const raw = storage.getItem(draftKey(owner, scope))
    if (!raw) return true
    const current = JSON.parse(raw)
    if (JSON.stringify(current.value) !== JSON.stringify(expected)) return false
    storage.removeItem(draftKey(owner, scope))
    changed()
    return true
  } catch { return false }
}

export function clearDeviceDrafts(storage: Storage) {
  try {
    const keys = Array.from({ length: storage.length }, (_, i) => storage.key(i)).filter((key): key is string => !!key?.startsWith(PREFIX))
    keys.forEach(key => storage.removeItem(key))
    changed()
  } catch {}
}

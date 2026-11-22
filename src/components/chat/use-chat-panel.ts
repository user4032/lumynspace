"use client"

import { useSyncExternalStore, type SetStateAction } from "react"

type Mode = "profile" | "clips" | "hidden"
const prefix = "lumyn:chat-panel:"
const changed = "lumyn:chat-panel-changed"
const memory = new Map<string, Mode>()
const valid = (value: string | null): value is Mode => value === "profile" || value === "clips" || value === "hidden"
function read(owner: string) {
  if (memory.has(owner)) return memory.get(owner)!
  try { const value = localStorage.getItem(prefix + owner); return valid(value) ? value : null } catch { return null }
}
function subscribe(listener: () => void) {
  const storage = (event: StorageEvent) => {
    if (event.key === null) memory.clear()
    else if (event.key.startsWith(prefix)) memory.delete(event.key.slice(prefix.length))
    else return
    listener()
  }
  window.addEventListener(changed, listener); window.addEventListener("storage", storage)
  return () => { window.removeEventListener(changed, listener); window.removeEventListener("storage", storage) }
}
export function useChatPanel(owner: string, saved: boolean) {
  const stored = useSyncExternalStore(subscribe, () => read(owner), () => null)
  const resolve = (value: Mode | null): Mode => value === "profile" && saved ? "clips" : value ?? (saved ? "clips" : "profile")
  const mode = resolve(stored)
  const setMode = (change: SetStateAction<Mode>) => {
    const next = typeof change === "function" ? change(resolve(read(owner))) : change
    memory.set(owner, next)
    try { localStorage.setItem(prefix + owner, next) } catch {}
    window.dispatchEvent(new Event(changed))
  }
  return { mode, setMode }
}

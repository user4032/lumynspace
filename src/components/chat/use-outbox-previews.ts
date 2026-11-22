"use client"

import { useEffect, useState, useSyncExternalStore } from "react"
import type { OutboxFile } from "@/lib/chat-outbox"

const EMPTY: Record<string, string> = {}
class PreviewStore {
  urls: Record<string, string> = EMPTY
  listeners = new Set<() => void>()
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener) } }
  snapshot = () => this.urls
  update(files: OutboxFile[]) {
    const next = Object.fromEntries(files.map(file => [file.id, this.urls[file.id] || URL.createObjectURL(file.blob)]))
    for (const [id, url] of Object.entries(this.urls)) if (!next[id]) URL.revokeObjectURL(url)
    this.urls = next
    this.listeners.forEach(listener => listener())
  }
  dispose() { Object.values(this.urls).forEach(url => URL.revokeObjectURL(url)); this.urls = EMPTY }
}
export function useOutboxPreviews(files: OutboxFile[]) {
  const [store] = useState(() => new PreviewStore())
  useEffect(() => { store.update(files) }, [files, store])
  useEffect(() => () => store.dispose(), [store])
  return useSyncExternalStore(store.subscribe, store.snapshot, () => EMPTY)
}

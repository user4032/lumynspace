"use client"

import { useSyncExternalStore } from "react"
import { isMockMode } from "@/lib/env"
import { presenceStore } from "@/lib/presence-store"

export function useOnlineStatus(id?: string, demoOnline = false) {
  return useSyncExternalStore(presenceStore.subscribe,
    () => isMockMode ? demoOnline : Boolean(id && presenceStore.isOnline(id)),
    () => isMockMode ? demoOnline : false)
}

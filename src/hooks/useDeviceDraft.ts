"use client"

import { useEffect, useRef, useState } from "react"
import { getSupabaseBrowserClient } from "@/lib/supabase/client"
import { readDeviceDraft, removeDeviceDraft, removeDeviceDraftIfUnchanged, writeDeviceDraft, type DeviceDraft } from "@/lib/device-drafts"

function localStorageOrNull() {
  try { return window.localStorage } catch { return null }
}

/** Explicit recovery avoids silently replacing a newer server article or another open editor. */
export function useDeviceDraft<T>(owner: string, scope: string, valid: (value: unknown) => value is T) {
  const [recovery, setRecovery] = useState<DeviceDraft<T> | null>(null)
  const [checked, setChecked] = useState("")
  const [stored, setStored] = useState<boolean | null>(null)
  const key = `${owner}:${scope}`
  const active = useRef(false)
  useEffect(() => {
    let cancelled = false
    active.current = true
    const storage = localStorageOrNull()
    queueMicrotask(() => {
      if (cancelled || !active.current) return
      setRecovery(owner && storage ? readDeviceDraft(storage, owner, scope, valid) : null)
      setChecked(key)
      setStored(null)
    })
    const subscription = getSupabaseBrowserClient()?.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT" || (session?.user.id && session.user.id !== owner)) {
        active.current = false
        if (event === "SIGNED_OUT" && storage) removeDeviceDraft(storage, owner, scope)
        setRecovery(null)
        setChecked("")
      }
    })
    return () => { cancelled = true; active.current = false; subscription?.data.subscription.unsubscribe() }
  }, [owner, scope, key, valid])
  return {
    ready: !!owner && checked === key,
    recovery,
    stored,
    persist(value: T, baseline: string | null) {
      if (!active.current || !owner || checked !== key) return false
      const storage = localStorageOrNull()
      const success = storage ? writeDeviceDraft(storage, owner, scope, value, baseline) : false
      setStored(success)
      return success
    },
    dismiss() { setRecovery(null) },
    clearIfUnchanged(expected: T) {
      const storage = localStorageOrNull()
      if (owner && storage && removeDeviceDraftIfUnchanged(storage, owner, scope, expected)) { setRecovery(null); setStored(null) }
    },
    clear() {
      const storage = localStorageOrNull()
      if (owner && storage) removeDeviceDraft(storage, owner, scope)
      setRecovery(null)
      setStored(null)
    },
  }
}

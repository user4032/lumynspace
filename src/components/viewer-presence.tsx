"use client"

import { useEffect, useRef } from "react"
import { isMockMode } from "@/lib/env"
import { getSupabaseBrowserClient } from "@/lib/supabase/client"
import { presenceStore } from "@/lib/presence-store"
import { useViewer } from "@/lib/viewer-store"

export function ViewerPresence({ ownerId }: { ownerId: string }) {
  const shareOnline = useViewer(state => state.privacy.showOnline)
  const shareRef = useRef(shareOnline)
  const syncRef = useRef<() => void>(() => {})
  useEffect(() => { shareRef.current = shareOnline; syncRef.current() }, [shareOnline])

  useEffect(() => {
    if (isMockMode || !ownerId) return
    const client = getSupabaseBrowserClient()
    if (!client) return
    let subscribed = false
    let disposed = false
    // Presence carries only public account IDs, never profile or message data.
    const channel = client.channel("lumyn:presence", { config: { presence: { key: ownerId } } })
    let desired = false
    let publishing: Promise<unknown> = Promise.resolve()
    const publish = (online: boolean) => {
      desired = online
      publishing = publishing.then(async () => {
        if (disposed || !subscribed || desired !== online) return
        if (online) await channel.track({ online: true })
        else await channel.untrack()
      }).catch(() => {})
    }
    const sync = () => publish(shareRef.current && document.visibilityState === "visible" && navigator.onLine)
    syncRef.current = sync
    channel.on("presence", { event: "sync" }, () => { if (!disposed) presenceStore.sync(channel.presenceState()) })
      .subscribe(status => {
        subscribed = status === "SUBSCRIBED"
        if (disposed) return
        if (subscribed) sync()
        else presenceStore.sync({})
      })
    const offline = () => { publish(false); presenceStore.sync({}) }
    const hide = () => publish(false)
    window.addEventListener("online", sync)
    window.addEventListener("offline", offline)
    window.addEventListener("pagehide", hide)
    window.addEventListener("pageshow", sync)
    document.addEventListener("visibilitychange", sync)
    return () => {
      disposed = true
      syncRef.current = () => {}
      presenceStore.sync({})
      window.removeEventListener("online", sync)
      window.removeEventListener("offline", offline)
      window.removeEventListener("pagehide", hide)
      window.removeEventListener("pageshow", sync)
      document.removeEventListener("visibilitychange", sync)
      void client.removeChannel(channel)
    }
  }, [ownerId])
  return null
}

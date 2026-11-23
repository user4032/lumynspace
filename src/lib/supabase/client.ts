"use client"

import { createBrowserClient } from "@supabase/ssr"
import type { SupabaseClient } from "@supabase/supabase-js"
import type { Database } from "@/types/database"
import { isSupabaseConfigured, SUPABASE_ANON_KEY, SUPABASE_URL } from "@/lib/env"
import { clearDeviceDrafts } from "@/lib/device-drafts"
import { clearChatOutbox } from "@/lib/chat-outbox"
import { clearChatDrafts } from "@/lib/chat-drafts"
import { invalidateChatUrlCache } from "@/lib/chat-url-cache"

let client: SupabaseClient<Database> | null = null

export function getSupabaseBrowserClient(): SupabaseClient<Database> | null {
  if (!isSupabaseConfigured) return null
  if (!client) {
    client = createBrowserClient<Database>(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { detectSessionInUrl: typeof window !== "undefined" && window.location.pathname === "/auth/desktop" ? false : true },
    })
    let sessionOwner: string | undefined
    let sessionKey: string | null | undefined
    client.auth.onAuthStateChange((event, session) => {
      let nextKey: string | null = null
      if (session) {
        let sessionId = session.access_token
        try { sessionId = JSON.parse(atob(session.access_token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).session_id || sessionId } catch {}
        nextKey = `${session.user.id}:${sessionId}`
      }
      if (event === "SIGNED_OUT" || sessionKey !== undefined && sessionKey !== nextKey) invalidateChatUrlCache()
      sessionKey = nextKey
      if (session?.user.id) sessionOwner = session.user.id
      if (event === "SIGNED_OUT") {
        try { clearDeviceDrafts(window.localStorage) } catch {}
        if (sessionOwner) { void clearChatOutbox(sessionOwner).catch(() => {}); void clearChatDrafts(sessionOwner).catch(() => {}) }
        sessionOwner = undefined
      }
    })
  }
  return client
}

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
    client.auth.onAuthStateChange((event, session) => {
      invalidateChatUrlCache()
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

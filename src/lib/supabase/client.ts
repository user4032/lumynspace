"use client"

import { createBrowserClient } from "@supabase/ssr"
import type { SupabaseClient } from "@supabase/supabase-js"
import type { Database } from "@/types/database"
import { isSupabaseConfigured, SUPABASE_ANON_KEY, SUPABASE_URL } from "@/lib/env"
import { clearDeviceDrafts } from "@/lib/device-drafts"

let client: SupabaseClient<Database> | null = null

export function getSupabaseBrowserClient(): SupabaseClient<Database> | null {
  if (!isSupabaseConfigured) return null
  if (!client) {
    client = createBrowserClient<Database>(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { detectSessionInUrl: typeof window !== "undefined" && window.location.pathname === "/auth/desktop" ? false : true },
    })
    client.auth.onAuthStateChange(event => {
      if (event === "SIGNED_OUT") {
        try { clearDeviceDrafts(window.localStorage) } catch {}
      }
    })
  }
  return client
}

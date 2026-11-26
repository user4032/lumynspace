import "server-only"

import { createClient, type SupabaseClient } from "@supabase/supabase-js"
import type { Database } from "@/types/database"
import { SUPABASE_SERVICE_ROLE_KEY, SUPABASE_URL } from "@/lib/env"

/** Server-only client for lookups RLS hides from the signed-in user (for example invite codes). */
export function getSupabaseServiceClient(): SupabaseClient<Database> | null {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) return null
  return createClient<Database>(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

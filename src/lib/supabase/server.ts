import "server-only"

import { cookies } from "next/headers"
import { cache } from "react"
import { connection } from "next/server"
import { createServerClient } from "@supabase/ssr"
import type { SupabaseClient } from "@supabase/supabase-js"
import type { Database } from "@/types/database"
import { redirect } from "next/navigation"
import { assuranceDecision } from "@/lib/auth-assurance"
import { sessionRevoked } from "@/lib/device-sessions"
import { isSupabaseConfigured, SUPABASE_ANON_KEY, SUPABASE_URL } from "@/lib/env"

export const getSupabaseServerClient = cache(async (options?: { allowPendingMfa?: boolean }): Promise<SupabaseClient<Database> | null> => {
  if (!isSupabaseConfigured) return null
  await connection()
  const cookieStore = await cookies()

  const client = createServerClient<Database>(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll() {
        return cookieStore.getAll()
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          )
        } catch {
        }
      },
    },
  })
  const { data: claims } = await client.auth.getClaims()
  if (claims?.claims?.sub) {
    if (!options?.allowPendingMfa) {
      const { data, error } = await client.auth.mfa.getAuthenticatorAssuranceLevel()
      const decision = assuranceDecision(data, error)
      if (decision === "error") throw new Error("Не вдалося перевірити захист входу. Спробуйте ще раз.")
      if (decision === "mfa") redirect("/auth/mfa")
    }
    const status = await client.rpc("my_session_status")
    if (status.data === false || sessionRevoked(status.error)) redirect("/login?reason=session-ended")
    if (status.error && status.error.message !== "account_deletion_pending" && !options?.allowPendingMfa) throw new Error("Не вдалося перевірити поточну сесію. Спробуйте ще раз.")
  }
  return client
})

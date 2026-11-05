"use server"

import { redirect } from "next/navigation"
import { getSupabaseServerClient } from "@/lib/supabase/server"

export async function signOut() {
  const supabase = await getSupabaseServerClient({ allowPendingMfa: true })
  if (supabase) await supabase.auth.signOut({ scope: "local" })
  redirect("/login")
}

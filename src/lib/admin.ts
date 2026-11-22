import "server-only"
import { notFound } from "next/navigation"
import { cache } from "react"
import { getSupabaseServerClient } from "@/lib/supabase/server"

type Rpc = (fn: string, args?: object) => PromiseLike<{ data: unknown; error: { message: string } | null }>

export const requireAdmin = cache(async () => {
  const supabase = await getSupabaseServerClient()
  if (!supabase) notFound()
  const { data } = await supabase.auth.getClaims()
  if (!data?.claims?.sub) notFound()
  const rpc = supabase.rpc as unknown as Rpc
  const { data: ok } = await rpc.call(supabase, "is_admin")
  if (ok !== true) notFound()
  return { supabase, userId: data.claims.sub as string, rpc: (fn: string, args?: object) => rpc.call(supabase, fn, args) }
})

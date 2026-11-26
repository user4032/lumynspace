function normalizeSupabaseUrl(raw: string | undefined) {
  return (raw ?? "").trim().replace(/\/rest\/v1\/?$/i, "").replace(/\/+$/, "")
}

export const SUPABASE_URL = normalizeSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL)
export const SUPABASE_ANON_KEY = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "").trim()
export const SUPABASE_SERVICE_ROLE_KEY = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim()

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY)
export const isMockMode = !isSupabaseConfigured
export const isPrivatePostMediaEnabled = process.env.NEXT_PUBLIC_PRIVATE_POST_MEDIA === "1"

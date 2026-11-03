import "server-only"

import { cache } from "react"
import { getSupabaseServerClient } from "@/lib/supabase/server"
import { UPDATE_ID, UPDATE_PAGE_SIZE } from "@/lib/updates"

export async function getPublishedUpdates(page: number) {
  const supabase = await getSupabaseServerClient()
  if (!supabase) return { articles: [], count: 0, error: null }
  const { data, count, error } = await supabase.from("updates")
    .select("*", { count: "exact" }).eq("status", "published")
    .order("published_at", { ascending: false }).order("id", { ascending: false })
    .range((page - 1) * UPDATE_PAGE_SIZE, page * UPDATE_PAGE_SIZE - 1)
  return { articles: data ?? [], count: count ?? 0, error }
}

// Навіть адміну публічний URL не показує чернетку.
export const getPublishedUpdate = cache(async (id: string) => {
  if (!UPDATE_ID.test(id)) return null
  const supabase = await getSupabaseServerClient()
  if (!supabase) return null
  const { data, error } = await supabase.from("updates").select("*").eq("id", id).eq("status", "published").maybeSingle()
  if (error) throw new Error("Не вдалося завантажити оновлення. Спробуйте ще раз.")
  return data
})

"use server"

import { getSupabaseServerClient } from "@/lib/supabase/server"
import { DEFAULT_CALM, readCalmPreferences, type CalmPreferences } from "@/lib/calm-preferences"
import type { ActionResult } from "./posts"
import type { Json } from "@/types/database"

export async function saveCalmPreferences(patch: Partial<CalmPreferences>): Promise<ActionResult<CalmPreferences>> {
  if (!patch || typeof patch!=="object" || Array.isArray(patch)) return { ok:false,error:"Перевірте налаштування" }
  const client = await getSupabaseServerClient()
  if (!client) return { ok: true, mock: true, data: readCalmPreferences(patch) }
  const { data: auth } = await client.auth.getClaims()
  if (!auth?.claims?.sub) return { ok: false, error: "Увійдіть в акаунт" }
  const normalized = readCalmPreferences(patch)
  const safe = Object.fromEntries(Object.keys(DEFAULT_CALM).filter(key => Object.hasOwn(patch,key)).map(key => [key,normalized[key as keyof CalmPreferences]]))
  const { data, error } = await client.rpc("patch_calm_preferences",{ p_patch: safe as Json })
  return error ? { ok: false, error: "Не вдалося зберегти налаштування. Спробуйте ще раз." } : { ok: true, data: readCalmPreferences(data) }
}

export async function mutePostThread(postId: string, muted: boolean): Promise<ActionResult> {
  if (!/^[a-f0-9-]{36}$/i.test(postId)) return { ok: false, error: "Допис ще не збережений" }
  const client = await getSupabaseServerClient()
  if (!client) return { ok: true, mock: true }
  const { data } = await client.auth.getClaims()
  const userId = data?.claims?.sub
  if (!userId) return { ok: false, error: "Увійдіть в акаунт" }
  const { error } = muted
    ? await client.from("post_thread_mutes").upsert({ user_id:userId, post_id:postId })
    : await client.from("post_thread_mutes").delete().eq("user_id",userId).eq("post_id",postId)
  return error ? { ok:false,error:"Не вдалося змінити сповіщення цієї розмови" } : { ok:true }
}

"use server"

import { headers } from "next/headers"
import { getSupabaseServerClient } from "@/lib/supabase/server"
import type { DeviceSession } from "@/lib/device-sessions"

export async function listDeviceSessions(): Promise<{ ok: true; sessions: DeviceSession[] } | { ok: false; error: string }> {
  const client = await getSupabaseServerClient()
  if (!client) return { ok:false,error:"Увійдіть, щоб переглянути пристрої." }
  const agent = (await headers()).get("user-agent")?.slice(0,512) ?? ""
  const touched = await client.rpc("touch_my_session", { p_user_agent: agent })
  if (touched.error) return {ok:false,error:"Не вдалося перевірити поточну сесію."}
  const {data,error} = await client.rpc("my_device_sessions")
  return error ? {ok:false,error:"Не вдалося завантажити пристрої. Спробуйте ще раз."} : {ok:true,sessions:data??[]}
}
export async function endDeviceSession(id: string | "others"): Promise<{ ok: boolean; error?: string }> {
  const client = await getSupabaseServerClient()
  if (!client) return {ok:false,error:"Увійдіть."}
  if (typeof id !== "string" || id !== "others" && !/^[a-f\d]{8}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{12}$/i.test(id)) return {ok:false,error:"Некоректний пристрій."}
  const {data,error} = id === "others" ? await client.rpc("revoke_other_sessions") : await client.rpc("revoke_my_session", {p_session:id})
  return error || data === false ? {ok:false,error:"Не вдалося завершити сесію. Оновіть список."} : {ok:true}
}

import "server-only"
import webpush from "web-push"
import { getSupabaseServerClient } from "@/lib/supabase/server"
import { getSupabaseAdminClient } from "@/lib/supabase/admin"
import { mayPush, readCalmPreferences, type PushCategory } from "@/lib/calm-preferences"

const VAPID_PUBLIC = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim()
const VAPID_PRIVATE = process.env.VAPID_PRIVATE_KEY?.trim()

export const isPushConfigured = Boolean(VAPID_PUBLIC && VAPID_PRIVATE)
if (isPushConfigured) webpush.setVapidDetails("mailto:support@lumyn.space", VAPID_PUBLIC!, VAPID_PRIVATE!)

export type PushPayload = { title: string; body: string; url: string; tag?: string }

/** Надіслати push усім підпискам користувача (нема підписок/ключів — тихо нічого). */
export async function pushToUser(userId: string, payload: PushPayload): Promise<void> {
  if (!isPushConfigured) return
  const supabase = await getSupabaseServerClient()
  const admin = getSupabaseAdminClient()
  if (!supabase || !admin) return
  const tag = payload.tag?.split(":")[0]
  const category: PushCategory | null = tag === "light" || tag === "repost" ? "light" : tag === "reply" ? "replies" : tag === "follow" ? "follows" : tag === "dm" ? "messages" : null
  if (!category) return
  const { data: auth } = await supabase.auth.getClaims()
  const actor = auth?.claims?.sub
  if (!actor || actor === userId) return
  const [prefs, blocks, mutes] = await Promise.all([
    admin.from("user_preferences").select("settings").eq("user_id",userId).maybeSingle(),
    admin.from("blocks").select("blocker_id").or(`and(blocker_id.eq.${userId},blocked_id.eq.${actor}),and(blocker_id.eq.${actor},blocked_id.eq.${userId})`).limit(1),
    admin.from("mutes").select("muter_id").eq("muter_id",userId).eq("muted_id",actor).limit(1),
  ])
  if (prefs.error || blocks.error || mutes.error || blocks.data?.length || mutes.data?.length || !mayPush(readCalmPreferences(prefs.data?.settings),category)) return
  const postId = payload.url.match(/^\/post\/([a-f0-9-]{36})$/i)?.[1]
  if (postId) {
    const muted = await admin.rpc("is_thread_muted",{ p_user:userId,p_post:postId })
    if (muted.error || muted.data) return
  }
  const conversationId = payload.url.match(/^\/messages\/([a-f0-9-]{36})$/i)?.[1]
  if (conversationId) {
    const membership = await admin.from("conversation_members").select("muted").eq("user_id",userId).eq("conversation_id",conversationId).maybeSingle()
    if (membership.error || !membership.data || membership.data.muted) return
  }
  const { data } = await supabase.rpc("push_endpoints_for", { p_user: userId })
  const subs = (Array.isArray(data) ? data : []) as { endpoint: string; p256dh: string; auth: string }[]
  await Promise.all(
    subs.map(async (s) => {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify(payload)
        )
      } catch (e) {
        // підписка протухла (браузер видалив) — прибираємо
        const status = (e as { statusCode?: number }).statusCode
        if (status === 404 || status === 410) {
          try {
            await supabase.rpc("push_remove_endpoint", { p_endpoint: s.endpoint })
          } catch {
            /* ігноруємо */
          }
        }
      }
    })
  )
}

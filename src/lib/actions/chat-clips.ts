"use server"

import { isMockMode } from "@/lib/env"
import { getSupabaseServerClient } from "@/lib/supabase/server"
import { listVideoPosts } from "@/lib/queries"
import type { Post } from "@/types"

export async function loadChatClips(): Promise<{ ok: true; posts: Post[] } | { ok: false; error: string }> {
  if (isMockMode) return { ok: true, posts: [] }
  try {
    const client = await getSupabaseServerClient()
    const claims = await client?.auth.getClaims()
    if (!claims?.data?.claims?.sub) return { ok: false, error: "Увійдіть, щоб переглядати кліпи." }
    return { ok: true, posts: await listVideoPosts(20, true) }
  } catch {
    return { ok: false, error: "Не вдалося завантажити кліпи. Спробуйте ще раз." }
  }
}

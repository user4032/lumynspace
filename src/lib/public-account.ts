import type { Session, SupabaseClient } from "@supabase/supabase-js"
import type { Database } from "@/types/database"
import type { User } from "@/types"
import { PUBLIC_PROFILE_COLUMNS, profileRowToUser, type PublicProfileRow } from "./profiles"

export type PublicAccount = { status: "loading" | "guest" | "signed-in"; user: User | null; email: string }
export const EMPTY_PUBLIC_ACCOUNT: PublicAccount = { status: "loading", user: null, email: "" }

export function observePublicAccount(client: SupabaseClient<Database>, update: (account: PublicAccount) => void) {
  let revision = 0, stopped = false
  let timer: ReturnType<typeof setTimeout> | undefined
  const apply = (session: Session | null) => {
    const current = ++revision
    clearTimeout(timer)
    if (stopped) return
    const auth = session?.user
    if (!auth || auth.is_anonymous) { update({ status: "guest", user: null, email: "" }); return }
    const fallback: User = { id: auth.id, username: "", name: "Ваш акаунт", bio: "", status: "", joinedAt: auth.created_at, followers: 0, following: 0, postsCount: 0 }
    update({ status: "signed-in", user: fallback, email: auth.email ?? "" })
    timer = setTimeout(() => {
      void Promise.resolve(client.from("profiles").select(PUBLIC_PROFILE_COLUMNS).eq("id", auth.id).maybeSingle()).then(({ data }) => {
        if (!stopped && current === revision && data) update({ status: "signed-in", user: profileRowToUser(data as PublicProfileRow), email: auth.email ?? "" })
      }).catch(() => {})
    }, 0)
  }
  const { data: { subscription } } = client.auth.onAuthStateChange((_event, session) => apply(session))
  return () => { stopped = true; revision++; clearTimeout(timer); subscription.unsubscribe() }
}

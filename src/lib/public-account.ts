import type { Session, SupabaseClient } from "@supabase/supabase-js"
import type { Database } from "@/types/database"
import type { User } from "@/types"
import { PUBLIC_PROFILE_COLUMNS, profileRowToUser, type PublicProfileRow } from "./profiles"

export type PublicAccount = { status: "loading" | "guest" | "signed-in"; user: User | null; email: string }
export const EMPTY_PUBLIC_ACCOUNT: PublicAccount = { status: "loading", user: null, email: "" }
const resolvedProfiles = new WeakMap<SupabaseClient<Database>, User>()

export function observePublicAccount(client: SupabaseClient<Database>, update: (account: PublicAccount) => void) {
  let revision = 0, stopped = false
  let timer: ReturnType<typeof setTimeout> | undefined
  const apply = (session: Session | null) => {
    const current = ++revision
    clearTimeout(timer)
    if (stopped) return
    const auth = session?.user
    if (!auth || auth.is_anonymous) { resolvedProfiles.delete(client); update({ status: "guest", user: null, email: "" }); return }
    const fallback: User = { id: auth.id, username: "", name: "Ваш акаунт", bio: "", status: "", joinedAt: auth.created_at, followers: 0, following: 0, postsCount: 0 }
    const cached = resolvedProfiles.get(client)
    if (cached && cached.id !== auth.id) resolvedProfiles.delete(client)
    update(cached?.id === auth.id ? { status: "signed-in", user: cached, email: auth.email ?? "" } : EMPTY_PUBLIC_ACCOUNT)
    const finish = (user: User) => {
      if (stopped || current !== revision) return
      resolvedProfiles.set(client, user)
      update({ status: "signed-in", user, email: auth.email ?? "" })
    }
    timer = setTimeout(() => {
      void Promise.resolve(client.from("profiles").select(PUBLIC_PROFILE_COLUMNS).eq("id", auth.id).maybeSingle()).then(({ data }) => {
        finish(data ? profileRowToUser(data as PublicProfileRow) : cached?.id === auth.id ? cached : fallback)
      }).catch(() => finish(cached?.id === auth.id ? cached : fallback))
    }, 0)
  }
  const { data: { subscription } } = client.auth.onAuthStateChange((_event, session) => apply(session))
  return () => { stopped = true; revision++; clearTimeout(timer); subscription.unsubscribe() }
}

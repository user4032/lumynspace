"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { ArrowUpRight } from "lucide-react"
import { getSupabaseBrowserClient } from "@/lib/supabase/client"
import { useMe } from "@/lib/viewer-store"
import { isMockMode } from "@/lib/env"
import { users, followingIds } from "@/lib/mock-data"
import { UserAvatar } from "@/components/user-avatar"
import type { User } from "@/types"
import { useDesktopNavigation } from "./sidebar-controls"

type Person = Pick<User, "id" | "username" | "name" | "avatarUrl">
type Profile = { id: string; username: string; display_name: string | null; avatar_url: string | null }
export function FollowingRail({ placement = "left" }: { placement?: "left" | "right" }) {
  const me = useMe()
  const { navigationMode } = useDesktopNavigation()
  const visible = (navigationMode === "sidebar") === (placement === "right")
  const [result, setResult] = useState<{ owner: string; people: Person[]; error: boolean } | null>(null)
  useEffect(() => {
    const client = getSupabaseBrowserClient()
    if (!visible || !me.id || !client || isMockMode) return
    let active = true
    void Promise.resolve(client.from("follows").select("profiles!follows_following_id_fkey(id,username,display_name,avatar_url)").eq("follower_id", me.id).eq("status", "accepted").order("created_at", { ascending: false }).limit(6)).then(({ data, error }) => {
      if (!active) return
      const profiles = (data ?? []) as unknown as { profiles: Profile | Profile[] | null }[]
      setResult({ owner: me.id, error: !!error, people: profiles.flatMap(row => Array.isArray(row.profiles) ? row.profiles : row.profiles ? [row.profiles] : []).map(profile => ({ id: profile.id, username: profile.username, name: profile.display_name || profile.username, avatarUrl: profile.avatar_url ?? undefined })) })
    }).catch(() => { if (active) setResult({ owner: me.id, people: [], error: true }) })
    return () => { active = false }
  }, [me.id, visible])
  if (!me.username || !visible) return null
  const people = isMockMode ? users.filter(user => followingIds.has(user.id)).slice(0, 6) : result?.owner === me.id ? result.people : null
  return <aside data-left-rail={placement === "left" ? "" : undefined} data-following-placement={placement} className={placement === "left" ? "sticky top-20 col-start-1 row-start-1 ml-auto hidden h-fit w-60 max-w-full px-4 py-4 group-data-[focus=true]/calm:hidden" : "shrink-0"}>
    <section className="rounded-2xl bg-card p-4"><div className="mb-3 flex items-center justify-between gap-2"><h2 className="text-sm font-medium">Ваші підписки</h2><Link href={`/${me.username}/following?from=home`} aria-label="Усі підписки" className="rounded p-1 text-muted-foreground hover:text-foreground"><ArrowUpRight className="size-4" /></Link></div>
      {!people ? <p className="text-xs text-muted-foreground">Завантаження…</p> : people.length ? <ul className="space-y-1">{people.map(person => <li key={person.id}><Link href={`/${person.username}`} className="flex min-w-0 items-center gap-2 rounded-lg py-2 text-sm hover:bg-muted"><UserAvatar user={person} size="sm" /><span className="min-w-0 truncate">{person.name}</span></Link></li>)}</ul> : <p className="text-xs leading-5 text-muted-foreground">{result?.error ? "Не вдалося завантажити підписки." : "Тут з’являться люди, яких ви читаєте."}</p>}
      <Link href="/explore" className="mt-3 inline-block text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">Знайти людей</Link>
    </section>
  </aside>
}

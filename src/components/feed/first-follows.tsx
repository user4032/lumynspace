"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { toggleFollow } from "@/lib/actions/social"
import { getSupabaseBrowserClient } from "@/lib/supabase/client"
import { useMe, useViewer } from "@/lib/viewer-store"

type Example = { id: string; author_id: string; author_username: string; author_display_name: string; content: string }

export function FirstFollows({ onFollow }: { onFollow: () => void }) {
  const me = useMe()
  const blocked = useViewer(s => s.blocked)
  const muted = useViewer(s => s.muted)
  const hidden = useViewer(s => s.hiddenPosts)
  const [examples, setExamples] = useState<Example[]>([])
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const client = getSupabaseBrowserClient()
    if (!client || !me.id || me.following > 0) return
    let current = true
    async function load() {
      if (!client) return
      const following = await client.from("follows").select("following_id").eq("follower_id", me.id).limit(1)
      if (!current || following.error || following.data.length) return
      const { data } = await client.from("feed_posts").select("id,author_id,author_username,author_display_name,content")
        .eq("audience", "public").neq("author_id", me.id).neq("content", "").is("reply_to", null)
        .is("repost_of", null).is("community_id", null).order("created_at", { ascending: false }).limit(48)
      if (!current || !data?.length) return
      const candidates = data.filter(p => !blocked.includes(p.author_id) && !muted.includes(p.author_id) && !hidden.includes(p.id))
      const ids = [...new Set(candidates.map(p => p.author_id))]
      if (!ids.length) return
      const profiles = await client.from("profiles").select("id").in("id", ids).eq("is_private", false)
      const publicIds = new Set(profiles.data?.map(p => p.id))
      if (current) setExamples(candidates.filter(p => publicIds.delete(p.author_id)).slice(0, 3))
    }
    void load()
    return () => { current = false }
  }, [me.id, me.following, blocked, muted, hidden])

  if (!examples.length || me.following > 0) return null
  async function follow(id: string) {
    setBusy(true)
    try {
      const result = await toggleFollow(id, true)
      if (!result.ok) { toast.error(result.error); return }
      setExamples([])
      onFollow()
    } finally { setBusy(false) }
  }
  return <section className="mx-3 my-4 rounded-2xl bg-card p-4">
    <h2 className="font-semibold">Кого читати у Lumyn</h2>
    {examples.map(post => <div className="mt-4 flex items-center gap-3" key={post.id}>
      <div className="min-w-0 flex-1"><Link className="font-medium" href={`/${post.author_username}`}>{post.author_display_name || post.author_username}</Link>
        <Link className="line-clamp-2 break-words text-sm text-muted-foreground" href={`/post/${post.id}`}>{post.content}</Link></div>
      <Button disabled={busy} size="sm" variant="outline" onClick={() => void follow(post.author_id)}>Читати</Button>
    </div>)}
  </section>
}

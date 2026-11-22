"use client"

import Link from "next/link"
import Image from "next/image"
import { useEffect, useState } from "react"
import { ArrowUpRight, FileText } from "lucide-react"
import { sharedPostPreview, type SharedPostPreview } from "@/lib/actions/post-sharing"
import { getSupabaseBrowserClient } from "@/lib/supabase/client"
import { UserAvatar } from "@/components/user-avatar"
import { useMe } from "@/lib/viewer-store"

export function PostLinkPreview({ id }: { id: string }) {
  const me = useMe()
  const [owner, setOwner] = useState("")
  const [result, setResult] = useState<{ owner: string; data: SharedPostPreview | null } | null>(null)
  useEffect(() => {
    const subscription = getSupabaseBrowserClient()?.auth.onAuthStateChange((_event, session) => setOwner(session?.user.id ?? ""))
    return () => subscription?.data.subscription.unsubscribe()
  }, [])
  useEffect(() => {
    if (!owner) return
    let active = true
    let sequence = 0
    const load = () => { const request = ++sequence; void sharedPostPreview(id, owner).then(data => { if (active && request === sequence) setResult({ owner, data }) }).catch(() => { if (active && request === sequence) setResult({ owner, data: null }) }) }
    load(); window.addEventListener("focus", load)
    return () => { active = false; window.removeEventListener("focus", load) }
  }, [id, owner])
  const data = owner === me.id && result?.owner === owner && (!result.data || result.data.id === id) ? result.data : undefined
  return <Link href={`/post/${id}`} data-post-preview className="mt-2 block min-w-0 max-w-80 overflow-hidden rounded-xl bg-black/5 text-inherit outline-none focus-visible:ring-2 focus-visible:ring-current dark:bg-white/5" onClick={event => event.stopPropagation()}>
    {data ? <><span className="flex items-center gap-2 p-3"><UserAvatar user={data.author} size="sm" /><span className="min-w-0 flex-1 truncate text-xs font-semibold">{data.author.name}</span><ArrowUpRight className="size-3.5 opacity-60" /></span>{data.text && <span className="block px-3 pb-3 text-sm leading-relaxed whitespace-pre-wrap">{data.text}</span>}{data.image && <Image src={data.image} alt="Фото з допису" width={640} height={480} unoptimized loading="lazy" className="max-h-56 w-full object-cover" />}</> : <span className="flex items-center gap-2 p-3 text-xs opacity-70"><FileText className="size-4" />{data === undefined ? "Завантажуємо допис…" : "Допис видалено або вам недоступний"}</span>}
  </Link>
}

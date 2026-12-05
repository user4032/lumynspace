"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { ChevronDown, Send, X } from "lucide-react"
import { UserAvatar } from "@/components/user-avatar"
import { VerifiedBadge } from "@/components/verified-badge"
import { Composer } from "@/components/feed/composer"
import { PostMediaView } from "@/components/feed/post-card"
import { RichText } from "@/components/feed/rich-text"
import { LightButton } from "@/components/feed/light-button"
import { usePostLight } from "@/hooks/usePostLight"
import { useNow } from "@/hooks/useNow"
import { formatCount, timeAgo } from "@/lib/format"
import { getSupabaseBrowserClient } from "@/lib/supabase/client"
import { resolveFeedRows } from "@/lib/feed-map"
import { currentUser, repliesFor, users } from "@/lib/mock-data"
import { isMockMode } from "@/lib/env"
import type { Post } from "@/types"
import { cn } from "@/lib/utils"

function demoReplies(id: string): Post[] {
  if (id === "demo-city-clip-reply-1") {
    return [{ ...repliesFor(id)[1], author: users[1], content: "Дякую! Це знято перед заходом сонця.", replies: 0 }]
  }
  if (/-reply-\d+(?:$|-)/.test(id)) return []
  return repliesFor(id).map((reply, index) => ({ ...reply, replies: id === "demo-city-clip" && index === 0 ? 1 : 0 }))
}

function useClipReplies(id: string, demo: boolean, enabled: boolean) {
  const mock = demo || isMockMode
  const [result, setResult] = useState<{ replies: Post[]; error?: boolean } | null>(null)
  useEffect(() => {
    if (!enabled || mock) return
    const client = getSupabaseBrowserClient()
    if (!client) return
    let active = true
    void (async () => {
      try {
        const { data, error } = await client.from("feed_posts").select("*").eq("reply_to", id)
          .order("created_at", { ascending: true }).limit(100)
        if (error) throw error
        const replies = await resolveFeedRows(client, data ?? [])
        if (active) setResult({ replies })
      } catch { if (active) setResult({ replies: [], error: true }) }
    })()
    return () => { active = false }
  }, [demo, enabled, id, mock])
  return mock ? { replies: enabled ? demoReplies(id) : [] } : result
}

function Comment({ post, demo, added, onReply, nested = false }: { post: Post; demo: boolean; added: Post[]; onReply: (post: Post) => void; nested?: boolean }) {
  const now = useNow()
  const light = usePostLight(post, undefined, demo)
  const [expanded, setExpanded] = useState(false)
  const localReplies = added.filter(reply => reply.replyTo === post.id)
  const showThread = expanded
  const thread = useClipReplies(post.id, demo, showThread)
  const children = [...(thread?.replies ?? []), ...localReplies.filter(reply => !thread?.replies.some(saved => saved.id === reply.id))]
  const name = <>{post.author.name} {post.author.verified && <VerifiedBadge className="size-3.5" />}</>
  return (
    <li className="grid min-w-0 grid-cols-[36px_minmax(0,1fr)] items-start gap-x-3 gap-y-3">
      {demo ? <UserAvatar user={post.author} size="md" /> : <Link href={`/${post.author.username}`} tabIndex={-1}><UserAvatar user={post.author} size="md" /></Link>}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2">
          {demo ? <span className="flex items-center gap-1 text-sm font-semibold">{name}</span> : <Link href={`/${post.author.username}`} className="flex items-center gap-1 text-sm font-semibold hover:underline">{name}</Link>}
          <time dateTime={post.createdAt} className="text-xs text-muted-foreground">{now ? timeAgo(post.createdAt, now) : ""}</time>
        </div>
        {post.content && <div className="mt-1 whitespace-pre-wrap wrap-anywhere text-sm leading-5"><RichText text={post.content} /></div>}
        <PostMediaView post={post} />
        <div className="mt-1 flex items-center gap-2">
          <LightButton postId={demo ? undefined : post.id} lit={light.lit} count={light.lights} onToggle={light.toggle} pending={light.pending} />
          {!demo && <button type="button" className="rounded-sm text-xs font-medium text-muted-foreground hover:text-foreground focus-visible:ring-2" onClick={() => { setExpanded(true); onReply(post) }}>Відповісти</button>}
        </div>
        {(post.replies > 0 || localReplies.length > 0) && (
          <button type="button" aria-expanded={showThread} className="mt-1.5 inline-flex items-center gap-1 border-l pl-2 text-xs font-medium text-muted-foreground hover:text-foreground" onClick={() => setExpanded(value => !value)}>
            {showThread ? "Сховати відповіді" : `Відповіді · ${formatCount(Math.max(post.replies, children.length))}`} <ChevronDown className={cn("size-3.5", expanded && "rotate-180")} />
          </button>
        )}
      </div>
      {showThread && (
        <div className={cn("col-span-2 min-w-0", !nested && "ml-4 border-l pl-3")}>
            {children.length ? <ul className="space-y-4">{children.map(reply => <Comment key={reply.id} post={reply} demo={demo} added={added} onReply={onReply} nested />)}</ul>
              : <p role="status" className="text-xs text-muted-foreground">{thread?.error ? "Не вдалося завантажити відповіді" : thread ? "Відповідей поки немає" : "Завантажуємо відповіді…"}</p>}
        </div>
      )}
    </li>
  )
}

export function ClipComments({ post, demo, embedded, dockSpace, onClose }: { post: Post; demo: boolean; embedded: boolean; dockSpace: boolean; onClose: () => void }) {
  const replies = useClipReplies(post.id, demo, true)
  const [added, setAdded] = useState<Post[]>([])
  const [replyTo, setReplyTo] = useState<Post | null>(null)
  const [text, setText] = useState("")
  const rootAdded = added.filter(reply => reply.replyTo === post.id)
  const visible = [...(replies?.replies ?? []), ...rootAdded]
  return (
    <aside data-clip-comments aria-label="Коментарі" className={cn(
      "absolute inset-x-0 z-40 flex h-[min(78%,40rem)] min-h-0 flex-col overflow-hidden rounded-t-2xl border border-border bg-background text-foreground motion-safe:animate-in motion-safe:slide-in-from-bottom-4",
      dockSpace ? "bottom-[var(--mobile-nav-space)] md:bottom-0" : "bottom-0",
      !embedded && "lg:relative lg:inset-auto lg:h-full lg:w-[min(37vw,28rem)] lg:shrink-0 lg:rounded-2xl lg:motion-safe:slide-in-from-right-3",
    )} onKeyDown={event => { if (event.key === "Escape") { event.stopPropagation(); onClose() } }}>
      <header className="flex min-h-12 shrink-0 items-center gap-2 border-b px-4">
        <h2 className="font-semibold">Коментарі</h2>
        <span className="text-sm tabular-nums text-muted-foreground">{formatCount(Math.max(post.replies + added.length, visible.length))}</span>
        <button type="button" aria-label="Закрити коментарі" onClick={onClose} className="ml-auto grid size-8 place-items-center rounded-full hover:bg-muted focus-visible:ring-2"><X className="size-4" /></button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4" tabIndex={0}>
        {!replies && <p role="status" className="text-sm text-muted-foreground">Завантажуємо коментарі…</p>}
        {replies?.error && <p role="status" className="text-sm text-muted-foreground">Не вдалося завантажити коментарі. Спробуйте відкрити панель знову.</p>}
        {replies && !replies.error && !visible.length && <p className="text-sm text-muted-foreground">Коментарів поки немає</p>}
        <ul className="space-y-5">{visible.map(comment => <Comment key={comment.clientKey ?? comment.id} post={comment} demo={demo} added={added} onReply={setReplyTo} />)}</ul>
      </div>
      <div className="shrink-0 border-t bg-background">
        {demo ? (
          <form className="flex items-center gap-2 p-3" onSubmit={event => {
            event.preventDefault()
            if (!text.trim()) return
            setAdded(list => [...list, { ...post, id: crypto.randomUUID(), author: currentUser, content: text.trim(), media: [], poll: null, replyTo: post.id, replies: 0, lights: 0, lit: false, createdAt: new Date().toISOString() }])
            setText("")
          }}>
            <input aria-label="Додати коментар" placeholder="Додати коментар…" value={text} maxLength={500} onChange={e => setText(e.target.value)} className="min-w-0 flex-1 rounded-full bg-muted px-4 py-2 text-sm" />
            <button type="submit" aria-label="Надіслати коментар" disabled={!text.trim()} className="grid size-9 place-items-center rounded-full bg-foreground text-background disabled:opacity-50"><Send className="size-4" /></button>
          </form>
        ) : <>
          {replyTo && <div className="flex items-center justify-between px-4 pt-2 text-xs text-muted-foreground">Відповідь @{replyTo.author.username}<button type="button" aria-label="Скасувати відповідь" onClick={() => setReplyTo(null)}><X className="size-4" /></button></div>}
          <Composer key={replyTo?.id ?? post.id} compact replyTo={replyTo?.id ?? post.id} placeholder="Додати коментар…" submitLabel="Надіслати" surface="flat"
            onPublish={comment => setAdded(list => [...list, comment])}
            onSettled={(id, saved) => setAdded(list => saved ? list.map(comment => comment.id === id ? saved : comment) : list.filter(comment => comment.id !== id))}
          />
        </>}
      </div>
    </aside>
  )
}

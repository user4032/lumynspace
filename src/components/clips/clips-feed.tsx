"use client"

import Link from "next/link"
import { useEffect, useRef, useState } from "react"
import type { ComponentType } from "react"
import { Bookmark, Clapperboard, MessageCircle } from "lucide-react"
import type { Post } from "@/types"
import { UserAvatar } from "@/components/user-avatar"
import { VerifiedBadge } from "@/components/verified-badge"
import { LightButton } from "@/components/feed/light-button"
import { ShareMenu } from "@/components/feed/post-actions"
import { RichText } from "@/components/feed/rich-text"
import { ClipComments } from "./clip-comments"
import { toggleBookmark } from "@/lib/actions/posts"
import { toast } from "sonner"
import { usePostLight } from "@/hooks/usePostLight"
import { useNow } from "@/hooks/useNow"
import { formatCount, timeAgo } from "@/lib/format"
import { accentVars } from "@/lib/accent"
import { isMockMode } from "@/lib/env"
import { cn } from "@/lib/utils"
import { useViewer, viewerActions } from "@/lib/viewer-store"
import { ClipAudioControls, ClipMedia, ClipSeekBar, type ClipAudio, type ClipMediaControls } from "./clip-media"
import { mediaActionStyles } from "@/components/ui/media-action-styles"

type ClipFooterData = { post: Post; now: number }
type ClipFooterProps = { controls: ClipMediaControls; data: ClipFooterData }

function ClipFooter({ controls, data }: ClipFooterProps) {
  const { post, now } = data
  return (
    <>
      <Link href={`/${post.author.username}`} className="flex items-center gap-2.5">
        <UserAvatar user={post.author} size="lg" borderless />
        <span className="min-w-0">
          <span className="flex items-center gap-1 truncate text-sm font-semibold">
            {post.author.name}
            {post.author.verified && <VerifiedBadge className="size-3.5" />}
          </span>
          <span className="block truncate text-xs text-white/70">
            @{post.author.username} · {now ? timeAgo(post.createdAt, now) : ""}
          </span>
        </span>
      </Link>
      <div className="mt-2 rounded-lg border border-white/10 bg-black/45 px-2 py-1.5 shadow-lg backdrop-blur-md">
        <ClipSeekBar controls={controls} />
      </div>
      {post.content && (
        <p className="mt-2.5 line-clamp-2 text-sm leading-snug text-white/90">
          <RichText text={post.content} />
        </p>
      )}
    </>
  )
}

function ClipPlayback({ src, audio, index, embedded, footerData, renderFooter }: {
  src: string
  audio: ClipAudio
  index: number
  embedded: boolean
  footerData: ClipFooterData
  renderFooter: ComponentType<ClipFooterProps>
}) {
  const autoplay = useViewer(s => s.calm.autoplay && !s.calm.focus)
  return <ClipMedia key={src} src={src} audio={audio} preload={index < 2 ? "auto" : "metadata"} autoplay={autoplay} embedded={embedded} footerData={footerData} renderFooter={renderFooter} />
}

function Clip({ post, index, audio, embedded = false, demo = false }: { post: Post; index: number; audio: ClipAudio; embedded?: boolean; demo?: boolean }) {
  const video = post.media.find((m) => m.type === "video")
  const [flash, setFlash] = useState(0)
  const [openComments, setOpenComments] = useState(false)
  const desktopPanel = !embedded || demo
  const [demoSaved, setDemoSaved] = useState(false)
  const bookmarked = useViewer(state => state.bookmarks.includes(post.id))
  const saved = demo ? demoSaved : bookmarked
  const light = usePostLight(post, () => setFlash(value => value + 1), demo)
  const now = useNow()

  async function bookmark() {
    if (demo) { setDemoSaved(value => !value); return }
    const next = !saved
    viewerActions.toggle("bookmarks", post.id, next)
    try {
      const result = await toggleBookmark(post.id, next)
      if (result.ok) return
      toast.error(result.error)
    } catch { toast.error("Не вдалося зберегти кліп") }
    viewerActions.toggle("bookmarks", post.id, !next)
  }

  if (video?.type !== "video") return null

  return (
    <section
      style={accentVars(post.author.accentColor)}
      onKeyDown={event => { if (event.key === "Escape" && openComments) setOpenComments(false) }}
      className={cn("relative flex h-full w-full snap-start snap-always overflow-hidden bg-black", openComments && desktopPanel && "lg:gap-3 lg:p-3")}
    >
      <div className={cn("relative flex h-full min-w-0 flex-1 items-center justify-center overflow-hidden", openComments && desktopPanel && "lg:rounded-2xl")}>
      {flash > 0 && (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 z-10 motion-reduce:hidden"
          style={{ boxShadow: "inset 0 0 120px -20px color-mix(in oklab, var(--glow) 60%, transparent)" }}
        />
      )}

      <ClipPlayback
        src={video.url}
        audio={audio}
        index={index}
        embedded={embedded}
        footerData={{ post, now }}
        renderFooter={ClipFooter}
      />

      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-48 bg-gradient-to-t from-black/75 to-transparent" />

      <div className={cn("absolute right-1 z-20 flex flex-col items-center gap-3 text-white sm:right-3", embedded ? "bottom-28" : "bottom-[calc(7rem+var(--mobile-nav-space))] md:bottom-28")}>
        <LightButton postId={demo ? undefined : post.id} lit={light.lit} count={light.lights} pending={light.pending} onToggle={light.toggle} size="lg" layout="stacked" />
        <button
          type="button"
          aria-label={`Відкрити коментарі: ${formatCount(post.replies)} відповідей`}
          onClick={(e) => {
            e.stopPropagation()
            setOpenComments(value => !value)
          }}
          className={mediaActionStyles.button}
        >
          <span className={mediaActionStyles.circle}>
            <MessageCircle className="size-6" />
          </span>
          <span data-public-count className={mediaActionStyles.caption}>{formatCount(post.replies)}</span>
        </button>
        <button type="button" aria-label={saved ? "Прибрати зі збережених" : "Зберегти кліп"} aria-pressed={saved} className={mediaActionStyles.button} onClick={() => void bookmark()}>
          <span className={mediaActionStyles.circle}><Bookmark className={cn("size-6", saved && "fill-current")} /></span>
          <span className={mediaActionStyles.caption}>{saved ? "Збережено" : "Зберегти"}</span>
        </button>
        {!demo && <ShareMenu post={post} variant="overlay" />}
      </div>
      </div>
      {openComments && (
        <>
          <div aria-hidden="true" className={cn("absolute inset-0 z-30 bg-black/50", desktopPanel && "lg:hidden")} onClick={() => setOpenComments(false)} />
          <ClipComments post={post} demo={demo} embedded={!desktopPanel} dockSpace={!embedded} onClose={() => setOpenComments(false)} />
        </>
      )}
    </section>
  )
}

export function ClipsFeed({ posts, embedded = false, demo = false }: { posts: Post[]; embedded?: boolean; demo?: boolean }) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const [audio, setAudio] = useState<ClipAudio>({ muted: true, volume: 1 })

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || (e.target instanceof Element && e.target.closest("input, textarea, select, video, button, [contenteditable=true], [role=slider], [data-clip-comments]"))) return
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return
      const el = containerRef.current
      if (!el) return
      if (embedded && !(e.target instanceof Node && el.contains(e.target))) return
      e.preventDefault()
      el.scrollBy({ top: (e.key === "ArrowDown" ? 1 : -1) * el.clientHeight, behavior: "smooth" })
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [embedded])

  if (!posts.length)
    return (
      <div className={cn("flex flex-col items-center justify-center gap-3 px-6 text-center", embedded ? "h-full" : "h-[calc(100dvh-3.5rem)]")}>
        <span className={cn("grid size-14 place-items-center rounded-2xl border bg-subtle", isMockMode && "opacity-70")}>
          <Clapperboard className="size-6 text-muted-foreground" />
        </span>
        <p className="text-sm font-medium">Кліпів поки немає</p>
        <p className="max-w-72 text-sm text-muted-foreground">
          Додайте до допису відео — і воно з&apos;явиться тут, у вертикальній стрічці.
        </p>
        <Link href="/?compose=1" className="mt-1 text-sm font-medium underline underline-offset-4">
          Зняти перший кліп
        </Link>
      </div>
    )

  return (
    <div data-clips-page data-embedded={embedded || undefined} className={cn("relative min-h-0 bg-black", embedded ? "h-full" : "h-[calc(100dvh-3.5rem)]")}>
      <ClipAudioControls audio={audio} onChange={setAudio} className={cn((!embedded || demo) && "lg:right-auto lg:left-3")} />
      <div
        ref={containerRef}
        tabIndex={embedded ? 0 : undefined}
        aria-label={embedded ? "Стрічка кліпів у розмові" : undefined}
        className="no-scrollbar h-full snap-y snap-mandatory overflow-y-auto overscroll-contain outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/70"
      >
        {posts.map((p, i) => (
          <Clip key={p.clientKey ?? p.id} post={p} index={i} audio={audio} embedded={embedded} demo={demo} />
        ))}
      </div>
    </div>
  )
}

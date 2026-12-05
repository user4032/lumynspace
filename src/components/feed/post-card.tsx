"use client"

import Link from "next/link"
import Image from "@/components/media-image"
import { useRouter } from "next/navigation"
import { useMemo, useRef, useState, useTransition, ViewTransition } from "react"
import { AnimatePresence, motion } from "framer-motion"
import { Download, Repeat2 } from "lucide-react"
import type { Post } from "@/types"
import { formatFullDate, formatShortDate, timeAgo } from "@/lib/format"
import { lifeFraction } from "@/lib/glow"
import { accentVars } from "@/lib/accent"
import { cn } from "@/lib/utils"
import { usePostLight } from "@/hooks/usePostLight"
import { usePostViews } from "@/hooks/usePostViews"
import { useNow } from "@/hooks/useNow"
import { UserAvatar } from "@/components/user-avatar"
import { VerifiedBadge } from "@/components/verified-badge"
import { Tooltip, TooltipContent, TooltipTrigger, Hint } from "@/components/ui/tooltip"
import { useModeration } from "@/components/moderation/use-moderation"
import { editPost } from "@/lib/actions/posts"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { CodeBlock } from "./code-block"
import { VideoPlayer } from "./video-player"
import { PollView } from "./poll-view"
import { PhotoLightbox, usePhotoLightbox } from "./photo-lightbox"
import { PostActions } from "./post-actions"
import { PostMenu } from "./post-menu"
import { CloseFriendsChip, CommunityLink, GlowBadge, PermanentBadge, ReasonChip } from "./post-meta"
import { RichText } from "./rich-text"
import { PostTextEditor } from "@/components/post-text-editor"
import { BuilderPostContext } from "@/components/projects/builder-post-context"
import { useI18n } from "@/lib/i18n/context"
import { useMe } from "@/lib/viewer-store"
import { plainPostLinkPreviewId } from "@/lib/link-embeds"
import { PostLinkPreviewCard } from "./post-link-preview-card"
import { PostImage } from "./post-image"
import { AudioFileCard } from "@/components/audio-file-card"
import { PhotoLoadFrame } from "./photo-load-frame"
import { GifFavoriteButton } from "@/components/gif-favorite-button"
import { gifMime } from "@/lib/gif-media"
import { gifMediaIdentity } from "@/lib/saved-gif-files"

export function PostMediaView({ post, className }: { post: Post; className?: string }) {
  const { t } = useI18n()
  const { index: photoIndex, shared, sources, open: openPhoto, close: closePhoto, viewer: photoViewer, restoreFocus } = usePhotoLightbox()
  const gallery = useRef<HTMLDivElement>(null)
  const photos = post.media.filter(media => media.type === "image")

  if (!post.media.length && !post.poll) return null
  return (
    <div ref={gallery} className={cn("mt-3 space-y-3", className)}>
      {post.media.map((m, i) => {
        if (m.type === "image")
          return (
            <div key={i} className="group/img relative overflow-hidden rounded-[14px] bg-muted">
              {gifMime(m.mime, m.url) && <GifFavoriteButton src={m.url} identity={`post:${gifMediaIdentity(m.url)}`} title={m.alt || "GIF із допису"} width={m.width} height={m.height} className="right-12 opacity-0 group-hover/img:opacity-100 [@media(hover:none)]:opacity-100" />}
              <a
                href={`${m.url}${m.url.includes("?") ? "&" : "?"}download=`}
                download
                aria-label={t("post.downloadPhoto")}
                onClick={(e) => e.stopPropagation()}
                className="absolute top-2 right-2 z-10 inline-flex size-8 items-center justify-center rounded-full bg-black/60 text-white opacity-0 backdrop-blur transition-opacity group-hover/img:opacity-100 focus-visible:opacity-100"
              >
                <Download className="size-4" />
              </a>
              <button
                type="button"
                aria-label={t("post.openPhoto")}
                data-photo-index={photos.indexOf(m)}
                onClick={(e) => {
                  e.stopPropagation()
                  openPhoto(photos.indexOf(m), e.currentTarget, gallery.current)
                }}
                className="block w-full cursor-zoom-in"
              >
                <PhotoLoadFrame key={m.url}>
                  <PostImage
                    src={m.url}
                    unoptimized={m.mime === "image/gif" || m.url.startsWith("/api/media/")}
                    alt={m.alt ?? ""}
                    width={m.width ?? 1200}
                    height={m.height ?? 800}
                  />
                </PhotoLoadFrame>
              </button>
            </div>
          )
        if (m.type === "audio") return <AudioFileCard key={m.url} src={m.url} name={m.name || "Аудіо"} />
        if (m.type === "video") return <VideoPlayer key={i} media={m} />
        if (m.type === "code") return <CodeBlock key={i} media={m} />
        return null
      })}
      {post.poll && <PollView postId={post.id} poll={post.poll} />}

      {photoIndex !== null && photos[photoIndex] && <PhotoLightbox photos={photos} index={photoIndex} shared={shared} sources={sources} viewerRef={photoViewer} onClose={closePhoto} onRestoreFocus={restoreFocus} />}
    </div>
  )
}

export function QuotedPost({ quote }: { quote: NonNullable<Post["quote"]> }) {
  const router=useRouter()
  const now = useNow()
  const { locale } = useI18n()
  const image = quote.media.find((media) => media.type === "image")
  return (
    <div
      role="link" tabIndex={0}
      onClick={event=>{event.stopPropagation();if((event.target as HTMLElement).closest("a,button,input") || window.getSelection()?.toString())return;router.push(`/post/${quote.id}`)}}
      onKeyDown={event=>{if(event.target===event.currentTarget && event.key==="Enter"){event.preventDefault();event.stopPropagation();router.push(`/post/${quote.id}`)}}}
      className="mt-3 block rounded-xl border px-3 py-2.5 transition-colors hover:bg-subtle/60"
    >
      <span className="flex items-center gap-1.5 text-[13px]">
        <UserAvatar user={quote.author} size="md" className="size-5" accentColor={quote.author.accentColor} />
        <span className="truncate font-semibold">{quote.author.name}</span>
        {quote.author.verified && <VerifiedBadge className="size-3.5" />}
        <span className="truncate text-muted-foreground">@{quote.author.username}</span>
        <span className="ml-auto shrink-0 text-[11px] text-muted-foreground">{now ? timeAgo(quote.createdAt, now, locale) : ""}</span>
      </span>
      {quote.content?.trim() && (
        <span className="mt-1 block line-clamp-6 text-sm leading-snug whitespace-pre-wrap text-foreground/80">
          <RichText text={quote.content}/>
        </span>
      )}
      {image?.type === "image" && (
        <Image
          src={image.url}
          unoptimized={image.url.startsWith("/api/media/")}
          alt={image.alt ?? ""}
          width={image.width ?? 640}
          height={image.height ?? 420}
          sizes="(max-width: 768px) 80vw, 560px"
          className="mt-2 max-h-48 w-full rounded-lg border object-cover"
        />
      )}
    </div>
  )
}

export function useSpotlight<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const onPointerMove = (e: React.PointerEvent<T>) => {
    const el = ref.current
    if (!el || e.pointerType !== "mouse") return
    const r = el.getBoundingClientRect()
    el.style.setProperty("--x", `${e.clientX - r.left}px`)
    el.style.setProperty("--y", `${e.clientY - r.top}px`)
  }
  return { ref, onPointerMove }
}

export function LightFlash({ flash }: { flash: number }) {
  return (
    <AnimatePresence>
      {flash > 0 && (
        <motion.span
          key={flash}
          aria-hidden
          className="pointer-events-none absolute inset-0 z-10 motion-reduce:hidden"
          style={{
            boxShadow:
              "inset 0 0 0 1px color-mix(in oklab, var(--glow) 70%, transparent), inset 0 0 48px -12px color-mix(in oklab, var(--glow) 55%, transparent)",
          }}
          initial={{ opacity: 0 }}
          animate={{ opacity: [0, 1, 0] }}
          transition={{ duration: 0.3, times: [0, 0.35, 1], ease: "easeOut" }}
        />
      )}
    </AnimatePresence>
  )
}

export function PostEditBox({ post, onDone }: { post: Post; onDone: (saved: Post | null) => void }) {
  const [text, setText] = useState(post.content)
  const [pending, startTransition] = useTransition()
  const { t } = useI18n()
  const save = () =>
    startTransition(async () => {
      const res = await editPost(post.id, text)
      if (res.ok) onDone({ ...post, content: text.trim(), edited: true })
      else toast.error(res.error)
    })
  return (
    <div className="mt-0.5" onClick={(e) => e.stopPropagation()}>
      <PostTextEditor
        autoFocus
        value={text}
        maxLength={2000}
        onValueChange={setText}
        onKeyDown={(e) => {
          if (e.key === "Escape") onDone(null)
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) save()
        }}
        aria-label={t("post.editAria")}
        className="field-sizing-content block max-h-[50vh] min-h-20 w-full resize-none rounded-lg border bg-background p-2.5 text-[15px] leading-[1.55] outline-none focus:border-ring"
      />
      <div className="mt-2 flex items-center justify-end gap-2">
        <Button variant="ghost" size="sm" className="rounded-full" onClick={() => onDone(null)}>
          {t("common.cancel")}
        </Button>
        <Button size="sm" className="rounded-full" disabled={!text.trim() || pending} onClick={save}>
          {t("common.save")}
        </Button>
      </div>
    </div>
  )
}

export function PostCard({
  post,
  index = 0,
  animate = false,
  stagger = false,
  preview = false,
  timeStyle = "relative",
}: {
  post: Post
  index?: number
  animate?: boolean
  stagger?: boolean
  preview?: boolean
  timeStyle?: "relative" | "date"
}) {
  const router = useRouter()
  const now = useNow()
  const mod = useModeration()
  const { locale, t } = useI18n()
  const viewer = useMe()
  const href = `/post/${post.id}`
  const [flash, setFlash] = useState(0)
  const [editing, setEditing] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [edited, setEdited] = useState<Post | null>(null)
  const shown = edited ?? post
  const previewPostId = useMemo(() => plainPostLinkPreviewId(shown), [shown])
  const light = usePostLight(post, () => setFlash((f) => f + 1), preview)
  const hasVisualMedia = shown.media.some(media => media.type === "image" || media.type === "video")
  const { views, ref: viewsRef } = usePostViews(post)
  const { ref: spotRef, onPointerMove } = useSpotlight<HTMLElement>()

  const isGlow = light.mode === "glow"
  const becamePermanent = post.mode === "glow" && light.mode === "permanent"
  const life = isGlow ? lifeFraction(light.expiresAt, now) : 1

  const onCardClick = (e: React.MouseEvent<HTMLElement>) => {
    const target = e.target as HTMLElement
    if (target.closest("a,button,[role=menuitem],[role=dialog],input,textarea")) return
    if (window.getSelection()?.toString()) return
    router.push(href)
  }

  const reposters = post.reposters ?? (post.repostedBy ? [post.repostedBy] : [])
  const repostCount = post.feedRepostCount ?? (post.repostedBy ? post.reposts || 1 : 0)
  const meta = repostCount > 0 || post.community || post.reason || post.audience === "close_friends"

  return (
    <ViewTransition name={`post-${post.id}`} share="morph" default="none">
      <motion.article
        ref={(element: HTMLElement | null) => {
          viewsRef.current = element
          spotRef.current = element
        }}
        onPointerMove={onPointerMove}
        data-feed-post={post.id}
        layout="position"
        initial={animate ? { opacity: 0, y: -12 } : stagger ? { opacity: 0, y: 12 } : { opacity: 0 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, height: 0, paddingTop: 0, paddingBottom: 0 }}
        transition={{
          duration: stagger ? 0.25 : 0.2,
          delay: stagger ? Math.min(index, 8) * 0.04 : 0,
          ease: [0.22, 1, 0.36, 1],
          layout: { type: "spring", stiffness: 380, damping: 36 },
        }}
        onClick={preview ? undefined : onCardClick}
        style={
          {
            ...accentVars(post.author.accentColor),
          } as React.CSSProperties
        }
        className={cn("spotlight group/post relative isolate mx-3 my-2.5 overflow-hidden rounded-2xl bg-card px-4 pb-1 transition-colors", hasVisualMedia ? "pt-4" : "pt-3", !preview && "cursor-pointer hover:bg-raised")}
      >
        <LightFlash flash={flash} />

        {meta && (
          <div className="mb-1.5 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 pl-[52px] text-xs font-medium text-muted-foreground">
            {repostCount > 0 && (
              <span className="inline-flex min-w-0 items-center gap-1.5">
                <Repeat2 className="size-3.5 shrink-0" />
                <span className="inline-flex shrink-0 -space-x-2">
                  {reposters.slice(0, 3).map((person) => (
                    <Hint key={person.id} content={person.name}><Link href={`/${person.username}`} aria-label={t("post.repostedBy", { name: person.name })} className="rounded-full ring-2 ring-card">
                      <UserAvatar user={person} size="md" className="size-5" accentColor={person.accentColor} />
                    </Link></Hint>
                  ))}
                </span>
                {repostCount === 1 && reposters[0]?.id === viewer.id ? (
                  <span>{t("post.youReposted")}</span>
                ) : repostCount === 1 && reposters[0] ? (
                  <Link href={`/${reposters[0].username}`} className="truncate hover:text-foreground hover:underline">
                    {t("post.repostedBy", { name: reposters[0].name })}
                  </Link>
                ) : (
                  <span className="truncate">{t("post.repostedByCount", { count: repostCount })}</span>
                )}
              </span>
            )}
            {post.reason ? (
              <ReasonChip reason={post.reason} onHide={() => mod.hidePost(post.id)} />
            ) : (
              post.community && repostCount === 0 && <CommunityLink community={post.community} />
            )}
            {post.audience === "close_friends" && <CloseFriendsChip />}
          </div>
        )}

        <div className="flex gap-3">
          {preview ? <UserAvatar user={post.author} size="lg" accentColor={post.author.accentColor} /> : (
            <Link href={`/${post.author.username}`} className="h-fit shrink-0 rounded-full">
              <UserAvatar user={post.author} size="lg" accentColor={post.author.accentColor} />
            </Link>
          )}

          <div className="min-w-0 flex-1">
            <header className={cn("flex items-center gap-1.5 text-[14.5px] leading-5", hasVisualMedia && "max-sm:min-h-10")}>
              {preview ? <span className="min-w-0 truncate font-semibold">{post.author.name}</span> : (
                <Link href={`/${post.author.username}`} className="flex min-w-0 items-center gap-1 font-semibold hover:underline">
                  <span className="truncate">{post.author.name}</span>
                  {post.author.verified && <VerifiedBadge />}
                </Link>
              )}
              <span className="truncate text-muted-foreground max-sm:hidden">@{post.author.username}</span>
              <span className="text-muted-foreground">·</span>
              {preview ? <time className="shrink-0 text-muted-foreground" dateTime={post.createdAt}>{timeStyle === "date" ? formatShortDate(post.createdAt, locale) : now ? timeAgo(post.createdAt, now, locale) : ""}</time> : <Tooltip>
                <TooltipTrigger asChild>
                  <Link href={href} className="shrink-0 text-muted-foreground hover:underline">
                    <time dateTime={post.createdAt}>{now ? timeAgo(post.createdAt, now, locale) : ""}</time>
                  </Link>
                </TooltipTrigger>
                <TooltipContent>{formatFullDate(post.createdAt, locale)}</TooltipContent>
              </Tooltip>}
              {shown.edited && <span className="text-xs text-muted-foreground">· {t("post.edited")}</span>}
              {isGlow && <GlowBadge post={{ expiresAt: light.expiresAt, lights: light.lights }} now={now} className="ml-1" />}
              {becamePermanent && (
                <motion.span initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} className="ml-1">
                  <PermanentBadge />
                </motion.span>
              )}
              <span inert={preview} className="contents"><PostMenu post={post} onEdit={() => setEditing(true)} /></span>
            </header>

            <div className={cn(isGlow && "glow-fade")} style={isGlow ? ({ "--life": life } as React.CSSProperties) : undefined}>
              {shown.replyContext && (
                <div className="mt-2">
                  <p className="mb-1 text-xs text-muted-foreground">{t("post.replyingTo", { name: shown.replyContext.author.name })}</p>
                  <QuotedPost quote={shown.replyContext} />
                </div>
              )}
              {editing ? (
                <PostEditBox
                  post={shown}
                  onDone={(saved) => {
                    setEditing(false)
                    if (saved) setEdited(saved)
                  }}
                />
              ) : (
                <>
                  {shown.content && (
                    <div
                      className={cn(
                        "mt-0.5 text-[15px] leading-[1.55] break-words whitespace-pre-wrap text-foreground/95",
                        !expanded && shown.content.length > 600 && "line-clamp-[12]",
                      )}
                    >
                      <BuilderPostContext post={shown} />
                      <RichText text={shown.content} />
                    </div>
                  )}
                  {shown.content.length > 600 && (
                    <button type="button" onClick={() => setExpanded((v) => !v)} className="mt-0.5 text-xs font-medium text-brand hover:underline">
                      {expanded ? t("post.collapse") : t("post.showMore")}
                    </button>
                  )}
                  {previewPostId && <PostLinkPreviewCard id={previewPostId} />}
                  <PostMediaView post={post} className={cn(hasVisualMedia && "max-sm:-mr-3 max-sm:ml-[-64px]")} />
                  {post.quote && <QuotedPost quote={post.quote} />}
                </>
              )}
            </div>

            <div className={cn("mt-1.5", hasVisualMedia && "max-sm:-ml-12 max-sm:py-1")}>
              <PostActions post={post} light={light} views={views} preview={preview} />
            </div>
          </div>
        </div>

        {isGlow && (
          <div aria-hidden className="absolute inset-x-0 bottom-0 h-[2px] bg-glow/10">
            <motion.div
              className="life-bar h-full rounded-r-full"
              initial={false}
              animate={{ width: `${Math.max(life * 100, 2)}%` }}
              transition={{ type: "spring", stiffness: 200, damping: 30 }}
            />
          </div>
        )}
      </motion.article>
    </ViewTransition>
  )
}

export function PostSkeleton({ media = false, className }: { media?: boolean; className?: string }) {
  return (
    <div className={cn("mx-3 my-2.5 flex gap-3 rounded-2xl bg-card px-4 py-4", className)} aria-hidden>
      <div className="shimmer size-10 shrink-0 rounded-full" />
      <div className="flex-1 space-y-2.5 pt-0.5">
        <div className="flex items-center gap-2">
          <div className="shimmer h-3.5 w-28 rounded" />
          <div className="shimmer h-3.5 w-20 rounded" />
        </div>
        <div className="shimmer h-3.5 w-[92%] rounded" />
        <div className="shimmer h-3.5 w-[70%] rounded" />
        {media && <div className="shimmer mt-3 aspect-[3/2] w-full rounded-xl" />}
        <div className="flex max-w-[440px] justify-between pt-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="shimmer h-3.5 w-8 rounded" />
          ))}
        </div>
      </div>
    </div>
  )
}

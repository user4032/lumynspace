"use client"

import Link from "next/link"
import { useEffect, useMemo, useState, ViewTransition } from "react"
import { useSearchParams } from "next/navigation"
import type { Post } from "@/types"
import { Quote } from "lucide-react"
import { UserAvatar } from "@/components/user-avatar"
import { VerifiedBadge } from "@/components/verified-badge"
import { FollowButton } from "@/components/profile/follow-button"
import { Button } from "@/components/ui/button"
import { getSupabaseBrowserClient } from "@/lib/supabase/client"
import { formatCount, formatFullDate, plural } from "@/lib/format"
import { lifeFraction } from "@/lib/glow"
import { accentVars } from "@/lib/accent"
import { cn } from "@/lib/utils"
import { usePostLight } from "@/hooks/usePostLight"
import { usePostViews } from "@/hooks/usePostViews"
import { useNow } from "@/hooks/useNow"
import { useMe } from "@/lib/viewer-store"
import { useT } from "@/lib/i18n/context"
import { Composer } from "./composer"
import { PostActions } from "./post-actions"
import { PostLightPeople } from "./post-light-people"
import { LightFlash, PostCard, PostEditBox, PostMediaView, QuotedPost, useSpotlight } from "./post-card"
import { PostMenu } from "./post-menu"
import { CloseFriendsChip, GlowBadge, PermanentBadge } from "./post-meta"
import { RichText } from "./rich-text"
import { BuilderPostContext } from "@/components/projects/builder-post-context"
import { ThreadMute } from "@/components/thread-mute"
import { plainPostLinkPreviewId } from "@/lib/link-embeds"
import { PostLinkPreviewCard } from "./post-link-preview-card"

export function PostDetail({ post, replies: initialReplies, guest = false }: { post: Post; replies: Post[]; guest?: boolean }) {
  const t = useT()
  const [replies, setReplies] = useState(initialReplies)
  const [flash, setFlash] = useState(0)
  const [replyFocus, setReplyFocus] = useState(0)
  const [editing, setEditing] = useState(false)
  const [edited, setEdited] = useState<Post | null>(null)
  const shown = edited ?? post
  const previewPostId = useMemo(() => plainPostLinkPreviewId(shown), [shown])
  const searchParams = useSearchParams()
  const [quoteMode, setQuoteMode] = useState(searchParams.get("quote") === "1")
  const light = usePostLight(post, () => setFlash((f) => f + 1))
  const now = useNow()
  const me = useMe()
  const { ref: spotRef, onPointerMove } = useSpotlight<HTMLElement>()
  const { views, ref: viewsRef } = usePostViews(post)
  const isGlow = light.mode === "glow"
  const life = isGlow ? lifeFraction(light.expiresAt, now) : 1

  return (
    <>
      <ViewTransition name={`post-${post.id}`} share="morph" default="none">
        <article
          ref={(el: HTMLElement | null) => {
            spotRef.current = el
            viewsRef.current = el
          }}
          onPointerMove={onPointerMove}
          style={accentVars(post.author.accentColor)}
          className="spotlight group/post relative overflow-hidden border-b px-4 pt-4"
        >
          <LightFlash flash={flash} />
          <div className="flex items-center gap-3">
            <Link href={`/${post.author.username}`}>
              <UserAvatar user={post.author} size="lg" accentColor={post.author.accentColor} />
            </Link>
            <div className="min-w-0 flex-1">
              <Link href={`/${post.author.username}`} className="flex items-center gap-1 font-semibold hover:underline">
                {post.author.name} {post.author.verified && <VerifiedBadge />}
              </Link>
              <p className="text-sm text-muted-foreground">@{post.author.username}</p>
            </div>
            {post.author.id !== me.id && <FollowStatusButton userId={post.author.id} />}
            <PostMenu post={post} className="ml-0 opacity-100" onEdit={() => setEditing(true)} />
          </div>

          {(isGlow || post.audience === "close_friends" || (post.mode === "glow" && !isGlow)) && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {isGlow && <GlowBadge post={{ expiresAt: light.expiresAt, lights: light.lights }} now={now} />}
              {post.mode === "glow" && !isGlow && <PermanentBadge />}
              {post.audience === "close_friends" && <CloseFriendsChip />}
              {isGlow && (
                <span className="text-xs text-muted-foreground">
                  Автор обрав тимчасовий формат Glow
                </span>
              )}
            </div>
          )}

          <BuilderPostContext post={shown} />
          {!guest && <ThreadMute postId={post.id} />}
          <div className={cn(isGlow && "glow-fade")} style={isGlow ? ({ "--life": life } as React.CSSProperties) : undefined}>
            {editing ? (
              <div className="mt-4">
                <PostEditBox
                  post={shown}
                  onDone={(saved) => {
                    setEditing(false)
                    if (saved) setEdited(saved)
                  }}
                />
              </div>
            ) : (
              <>
                {shown.content && (
                  <p className="mt-4 text-[17px] leading-[1.6] break-words whitespace-pre-wrap">
                    <RichText text={shown.content} />
                  </p>
                )}
                {previewPostId && <PostLinkPreviewCard id={previewPostId} />}
                <PostMediaView post={post} />
                {post.quote && <QuotedPost quote={post.quote} />}
              </>
            )}
          </div>

          <p className="mt-4 text-sm text-muted-foreground">
            <time dateTime={post.createdAt}>{formatFullDate(post.createdAt)}</time>
            {shown.edited && <span className="ml-1.5">· змінено</span>}
            <span data-public-count><span className="mx-1.5">·</span><span className="font-medium text-foreground tabular">{formatCount(views)}</span>{" "}{plural(views, ["перегляд", "перегляди", "переглядів"])}</span>
          </p>

          <div data-public-count className="mt-3 flex gap-5 border-y py-3 text-sm">
            <span><b className="font-semibold tabular">{formatCount(post.reposts)}</b> <span className="text-muted-foreground">{plural(post.reposts, ["репост", "репости", "репостів"])}</span></span>
            {!guest && light.lights > 0 ? (
              <PostLightPeople postId={post.id} lit={light.lit}>
                <button type="button" disabled={light.pending} aria-label={t("post.light.people")} className="rounded-sm text-left hover:underline focus-visible:ring-2 focus-visible:ring-ring">
                  <b className="font-semibold tabular">{formatCount(light.lights)}</b> <span className="text-muted-foreground">світла</span>
                </button>
              </PostLightPeople>
            ) : <span><b className="font-semibold tabular">{formatCount(light.lights)}</b> <span className="text-muted-foreground">світла</span></span>}
            <span><b className="font-semibold tabular">{formatCount(post.replies)}</b> <span className="text-muted-foreground">{plural(post.replies, ["відповідь", "відповіді", "відповідей"])}</span></span>
          </div>

          <div className="py-1">
            {guest ? (
              <div className="mt-2 flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-subtle/60 p-4">
                <p className="text-sm text-muted-foreground">Відповідати, світити й зберігати — після входу.</p>
                <Button asChild size="sm" className="rounded-full">
                  <Link href={`/login?next=${encodeURIComponent(`/post/${post.id}?reply=1`)}`}>Відповісти в Lumyn</Link>
                </Button>
              </div>
            ) : (
              <PostActions post={post} light={light} size="lg" views={views} onReply={() => setReplyFocus((n) => n + 1)} />
            )}
          </div>

          {isGlow && (
            <div aria-hidden className="absolute inset-x-0 bottom-0 h-[2px] bg-glow/10">
              <div className="life-bar h-full rounded-r-full transition-[width] duration-500" style={{ width: `${Math.max(life * 100, 2)}%` }} />
            </div>
          )}
        </article>
      </ViewTransition>

      <ViewTransition enter="thread-in" default="none">
        <div>
          {guest ? (
            <div className="px-4 py-6 text-center">
              <p className="text-sm text-muted-foreground">Відповіді бачать лише користувачі Lumyn</p>
              <Button asChild variant="outline" size="sm" className="mt-3 rounded-full">
                <Link href={`/login?next=/post/${post.id}`}>Увійти, щоб читати відповіді</Link>
              </Button>
            </div>
          ) : quoteMode ? (
            <div className="border-b px-4 py-3">
              <p className="mb-2 flex items-center gap-2 text-xs font-medium text-muted-foreground">
                <Quote className="size-3.5" /> Цитуєте допис @{post.author.username}
              </p>
              <Composer
                quote={post}
                onCancelQuote={() => setQuoteMode(false)}
                placeholder="Додайте свої слова до цитати…"
                submitLabel="Цитувати"
              />
            </div>
          ) : (
            <>
              <Composer
                compact
                replyTo={post.id}
                focusSignal={replyFocus + (searchParams.get("reply") === "1" ? 1 : 0)}
                placeholder={`Відповісти @${post.author.username}…`}
                submitLabel="Відповісти"
                onPublish={(p) => setReplies((r) => [p, ...r])}
                onSettled={(localId, saved) =>
                  setReplies((r) => (saved ? r.map((p) => (p.id === localId ? saved : p)) : r.filter((p) => p.id !== localId)))
                }
              />
              {replies.map((r, i) => (
                <PostCard key={r.clientKey ?? r.id} post={r} index={i} animate={Boolean(r.clientKey) || r.id.startsWith("local-")} />
              ))}
            </>
          )}
        </div>
      </ViewTransition>
    </>
  )
}

function FollowStatusButton({ userId }: { userId: string }) {
  const [following, setFollowing] = useState(false)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const supabase = getSupabaseBrowserClient()
    if (!supabase) return
    supabase.auth.getUser().then(({ data }) => {
      const me = data.user?.id
      if (!me) return setReady(true)
      supabase
        .from("follows")
        .select("status")
        .match({ follower_id: me, following_id: userId })
        .maybeSingle()
        .then(({ data }) => {
          setFollowing(data?.status === "accepted")
          setReady(true)
        })
    })
  }, [userId])

  if (!ready) return null
  return <FollowButton userId={userId} initial={following} />
}

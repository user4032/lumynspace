"use client"

import { useCallback, useMemo, useState } from "react"
import { AnimatePresence, motion } from "framer-motion"
import { ArrowUp, Check, Search } from "lucide-react"
import type { FeedTab, Post } from "@/types"
import { useInfiniteFeed } from "@/hooks/useInfiniteFeed"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import Link from "next/link"
import { FirstFollows } from "./first-follows"
import { Composer } from "./composer"
import { FeedTuner } from "./feed-tuner"
import { StoriesBar } from "@/components/stories/stories-bar"
import { PostCard, PostSkeleton } from "./post-card"
import { FeedTunerContext } from "./post-meta"
import { useI18n } from "@/lib/i18n/context"
import type { MessageKey } from "@/lib/i18n/messages"
import { viewerActions, useViewer } from "@/lib/viewer-store"
import { saveCalmPreferences } from "@/lib/actions/calm"
import { toast } from "sonner"

const TABS: { value: FeedTab; labelKey: MessageKey }[] = [
  { value: "for-you", labelKey: "feed.tab.forYou" },
  { value: "following", labelKey: "feed.tab.following" },
]

export function FeedTabs({ value, onChange }: { value: FeedTab; onChange: (v: FeedTab) => void }) {
  const t = useI18n().t
  return (
    <div role="tablist" aria-label={t("feed.aria")} className="flex flex-1 gap-1 rounded-full bg-subtle p-1">
      {TABS.map((tab) => {
        const active = tab.value === value
        return (
          <button
            key={tab.value}
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.value)}
            className={cn(
              "h-11 flex-1 rounded-full text-sm font-medium transition-colors sm:h-8",
              active ? "bg-card text-foreground shadow-[0_1px_3px_rgb(0_0_0/0.35)]" : "text-muted-foreground hover:text-foreground"
            )}
          >
            {t(tab.labelKey)}
          </button>
        )
      })}
    </div>
  )
}

function FeedList({ tab }: { tab: FeedTab }) {
  const { posts, firstPage, loading, hasMore, loadNext, prepend, settle, error, retry, newCount, clearNew, rememberPosition } = useInfiniteFeed(tab)
  const focus = useViewer(s => s.calm.focus)
  const [freshIds, setFreshIds] = useState<Set<string>>(new Set())
  const { t, tp } = useI18n()

  const onPublish = (post: Post) => {
    setFreshIds((s) => new Set(s).add(post.id))
    prepend(post)
  }

  const onSettled = (localId: string, post: Post | null) => {
    if (post) setFreshIds((s) => new Set(s).add(post.id))
    settle(localId, post)
  }

  const firstIndex = useMemo(() => {
    const m = new Map<string, number>()
    let i = 0
    for (const p of posts) if (firstPage.has(p.id)) m.set(p.id, i++)
    return m
  }, [posts, firstPage])

  return (
    <>
      {!focus && <StoriesBar />}
      <Composer surface="card" onPublish={onPublish} onSettled={onSettled} />
      <AnimatePresence initial={false}>
        {newCount > 0 && (
          <motion.button
            key="new-posts"
            type="button"
            initial={{ y: -10, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -10, opacity: 0 }}
            onClick={() => {
              clearNew()
              window.scrollTo({ top: 0, behavior: "smooth" })
            }}
            className="z-20 mx-auto -mb-2 flex items-center gap-1.5 rounded-full border bg-background/95 px-3.5 py-1.5 text-xs font-medium shadow-md backdrop-blur"
          >
            <ArrowUp className="size-3.5 text-brand" />
            {tp("feed.newPosts", newCount)} {t("feed.newPostsSuffix")}
          </motion.button>
        )}
      </AnimatePresence>
      {tab === "following" && posts.length > 0 && (
        <p className="mx-3 my-2.5 hidden rounded-xl bg-subtle/60 px-3 py-2 text-xs text-muted-foreground sm:block">
          {t("feed.followingHint")}
        </p>
      )}
      <div onClickCapture={event => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
        const anchor = (event.target as HTMLElement).closest<HTMLElement>("[data-feed-post]")
        if (anchor && event.currentTarget.contains(anchor)) rememberPosition(anchor)
      }}>
        <AnimatePresence initial={false}>
          {posts.map((post) => (
            <PostCard
              key={post.clientKey ?? post.id}
              post={post}
              index={firstIndex.get(post.id) ?? 0}
              stagger={firstIndex.has(post.id)}
              animate={freshIds.has(post.id)}
            />
          ))}
        </AnimatePresence>
      </div>

      {loading && (
        <div>
          <PostSkeleton />
          <PostSkeleton media />
          <PostSkeleton />
        </div>
      )}

      {error && (
        <div className="flex flex-col items-center gap-3 px-4 py-10 text-center">
          <p className="text-sm text-muted-foreground">{t("feed.error", { error })}</p>
          <Button variant="secondary" size="sm" onClick={() => void retry()}>{t("common.retry")}</Button>
        </div>
      )}

      {!loading && !error && posts.length === 0 && (
        <div className="flex flex-col items-center gap-3 px-4 py-16 text-center">
          <span className="inline-flex size-10 items-center justify-center rounded-full border text-muted-foreground">
            <Search className="size-4" />
          </span>
          <p className="text-sm font-medium">{tab === "following" ? t("feed.emptyFollowingTitle") : t("feed.emptyForYouTitle")}</p>
          <p className="max-w-xs text-xs leading-relaxed text-muted-foreground">
            {tab === "following" ? t("feed.emptyFollowingBody") : t("feed.emptyForYouBody")}
          </p>
          <Button asChild size="sm" variant="secondary" className="rounded-full">
            <Link href="/explore">{t("feed.findPeople")}</Link>
          </Button>
        </div>
      )}

      {hasMore && !loading && !error && (
        <div className="flex flex-col items-center gap-3 px-4 py-10 text-center">
          <p className="text-sm text-muted-foreground">Цю добірку переглянуто. Можна повернутися до своїх справ.</p>
          <Button variant="outline" onClick={() => void loadNext()}>Показати наступні дописи</Button>
        </div>
      )}

      {!hasMore && !loading && posts.length > 0 && (
        <div className="flex flex-col items-center gap-2 px-4 py-14 text-center">
          <span className="inline-flex size-9 items-center justify-center rounded-full border text-muted-foreground">
            <Check className="size-4" />
          </span>
          <p className="text-sm font-medium">{t("feed.allSeen")}</p>
          <p className="text-xs text-muted-foreground">{t("feed.allSeenBody")}</p>
        </div>
      )}
    </>
  )
}

export function Feed() {
  const preferredTab = useViewer(s => s.calm.feedTab)
  const focus = useViewer(s => s.calm.focus)
  const tab: FeedTab = focus ? "following" : preferredTab
  const setTab = useCallback((value: FeedTab) => {
    viewerActions.setCalm({ feedTab:value })
    void saveCalmPreferences({ feedTab:value }).then(result => { if (!result.ok) toast.error("Вкладку змінено, але зберегти вибір в акаунті не вдалося") })
  },[])
  const [followVersion, setFollowVersion] = useState(0)
  const [tunerOpen, setTunerOpen] = useState(false)
  const tunerCtx = useMemo(
    () => ({
      open: () => {
        setTab("for-you")
        window.scrollTo({ top: 0, behavior: "smooth" })
        setTimeout(() => setTunerOpen(true), 250)
      },
    }),
    [setTab]
  )
  return (
    <FeedTunerContext.Provider value={tunerCtx}>
      <div className="sticky top-14 z-30 bg-background/65 px-3 py-2.5 backdrop-blur-xl">
        <div className="flex items-center gap-1.5">
          {focus ? <p className="flex-1 px-3 py-1.5 text-sm text-muted-foreground">Підписки · Режим фокуса</p> : <FeedTabs value={tab} onChange={setTab} />}
          <AnimatePresence initial={false}>
            {tab === "for-you" && !focus && (
              <motion.div
                initial={{ opacity: 0, width: 0 }}
                animate={{ opacity: 1, width: 40 }}
                exit={{ opacity: 0, width: 0 }}
                className="flex shrink-0 justify-center overflow-hidden"
              >
                <div className="grid size-10 shrink-0 place-items-center rounded-full bg-subtle">
                  <FeedTuner open={tunerOpen} onOpenChange={setTunerOpen} />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
      {!followVersion && <FirstFollows onFollow={() => { setFollowVersion(1); setTab("following") }} />}
      <FeedList key={`${tab}-${followVersion}`} tab={tab} />
    </FeedTunerContext.Provider>
  )
}

"use client"

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import { fetchFeedPage } from "@/lib/feed"
import { scorePost } from "@/lib/mock-data"
import { isMockMode } from "@/lib/env"
import { useViewer } from "@/lib/viewer-store"
import type { FeedTab, Post } from "@/types"
import { RequestGeneration } from "@/lib/request-generation"
import { feedErrorMessage } from "@/lib/feed-error"

type State = {
  posts: Post[]
  cursor: number | null
  before: string | null
  loading: boolean
  error: string | null
  firstPage: Set<string>
  newCount: number
}

type FeedSnapshot = { owner: string; tab: FeedTab; state: State; anchor: string; top: number; scrollY: number }
const feedSnapshots = new Map<string, FeedSnapshot>()

const seenKey = (tab: FeedTab) => `lumyn:feed-head:${tab}`

function newSinceSeen(tab: FeedTab, page: Post[]): number {
  if (typeof window === "undefined" || !page.length) return 0
  try {
    const seen = window.localStorage.getItem(seenKey(tab))
    if (!seen) return 0
    return Math.min(page.filter((p) => (p.feedActivityAt ?? p.createdAt) > seen && !p.id.startsWith("local-")).length, page.length)
  } catch {
    return 0
  }
}

export function useInfiniteFeed(tab: FeedTab) {
  const owner = useViewer(s => s.self?.id ?? s.profile.username)
  const prefs = useViewer((s) => s.feedPrefs)
  const blocked = useViewer((s) => s.blocked)
  const muted = useViewer((s) => s.muted)
  const hiddenPosts = useViewer((s) => s.hiddenPosts)
  const hiddenAuthors = useMemo(() => [...blocked, ...muted], [blocked, muted])

  const [state, setState] = useState<State>({ posts: [], cursor: 0, before: null, loading: true, error: null, firstPage: new Set(), newCount: 0 })
  const requests = useRef(new RequestGeneration())
  const restoring = useRef<FeedSnapshot | null>(null)
  const stateRef = useRef(state)
  const prefsRef = useRef(prefs)
  const hiddenRef = useRef(hiddenAuthors)
  useEffect(() => {
    stateRef.current = state
    prefsRef.current = prefs
    hiddenRef.current = hiddenAuthors
  })

  const loadMore = useCallback(
    async (cursor: number | null, reset = false) => {
      if (cursor === null) return
      const token = requests.current.begin(reset)
      if (token === null) return
      setState((s) => ({ ...s, loading: true, error: null }))
      try {
        const loaded = reset ? [] : stateRef.current.posts
        const page = await fetchFeedPage(tab, {
          cursor,
          prefs: prefsRef.current,
          exclude: loaded.map((p) => p.id),
          hiddenAuthors: hiddenRef.current,
          before: reset ? null : stateRef.current.before,
        })
        if (!requests.current.current(token)) return
        setState((s) => {
          if (!requests.current.current(token)) return s
          const base = reset ? [] : s.posts
          const seen = new Set(base.map((p) => p.id))
          return {
            posts: [...base, ...page.posts.filter((p) => !seen.has(p.id))],
            cursor: page.nextCursor,
            before: page.nextBefore ?? (reset ? page.posts.at(-1)?.feedActivityAt ?? page.posts.at(-1)?.createdAt ?? null : s.before),
            loading: false,
            error: null,
            firstPage: reset ? new Set(page.posts.map((p) => p.id)) : s.firstPage,
            newCount: reset ? newSinceSeen(tab, page.posts) : s.newCount,
          }
        })
      } catch (e) {
        if (requests.current.current(token)) setState((s) => requests.current.current(token) ? ({ ...s, loading: false, error: feedErrorMessage(e) }) : s)
      } finally {
        requests.current.finish(token)
      }
    },
    [tab]
  )

  useEffect(() => {
    const gate = requests.current
    const snapshot = feedSnapshots.get(window.history.state?.lumynFeedEntry)
    if (snapshot && snapshot.tab === tab && snapshot.owner === owner) {
      restoring.current = snapshot
      setState(snapshot.state)
    } else {
      setState({ posts: [], cursor: 0, before: null, loading: true, error: null, firstPage: new Set(), newCount: 0 })
      void loadMore(0, true)
    }
    return () => gate.invalidate(true)
  }, [loadMore, owner, tab])

  useLayoutEffect(() => {
    const snapshot = restoring.current
    if (!snapshot || state.loading) return
    restoring.current = null
    const anchor = document.querySelector<HTMLElement>(`[data-feed-post="${CSS.escape(snapshot.anchor)}"]`)
    const top = anchor ? window.scrollY + anchor.getBoundingClientRect().top - snapshot.top : snapshot.scrollY
    window.scrollTo({ top, behavior: "instant" })
  }, [state])

  const rememberPosition = (anchor: HTMLElement) => {
    const id = anchor.dataset.feedPost
    if (window.location.pathname !== "/" || !id || !stateRef.current.posts.length) return
    const entry: string = window.history.state?.lumynFeedEntry ?? (globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`)
    if (!window.history.state?.lumynFeedEntry) {
      window.history.replaceState({ ...window.history.state, lumynFeedEntry: entry }, "")
    }
    feedSnapshots.delete(entry)
    feedSnapshots.set(entry, {
      owner, tab, anchor: id, top: anchor.getBoundingClientRect().top, scrollY: window.scrollY,
      state: { ...stateRef.current, posts: stateRef.current.posts.filter(post => !post.id.startsWith("local-")), loading: false },
    })
    const oldest = feedSnapshots.keys().next().value
    if (feedSnapshots.size > 4 && oldest) feedSnapshots.delete(oldest)
  }

  const lastPrefs = useRef(prefs)
  useEffect(() => {
    if (lastPrefs.current === prefs) return
    lastPrefs.current = prefs
    if (tab !== "for-you") return
    if (isMockMode) {
      setState((s) => ({
        ...s,
        posts: [...s.posts]
          .map((p) => ({ p, score: p.id.startsWith("local-") ? Infinity : scorePost(p, prefs) }))
          .sort((a, b) => b.score - a.score)
          .map(({ p }) => p),
      }))
      return
    }
    requests.current.invalidate(true)
    setState(s => ({ ...s, loading: true, error: null }))
    const t = setTimeout(() => void loadMore(0, true), 450)
    return () => clearTimeout(t)
  }, [prefs, tab, loadMore])

  const prepend = useCallback((post: Post) => {
    setState((s) => ({ ...s, posts: [post, ...s.posts] }))
  }, [])

  const clearNew = useCallback(() => {
    setState((s) => {
      const head = s.posts.find((p) => !p.id.startsWith("local-"))
        if (head) {
        try {
          window.localStorage.setItem(seenKey(tab), head.feedActivityAt ?? head.createdAt)
        } catch {
        }
      }
      return { ...s, newCount: 0 }
    })
  }, [tab])

  const settle = useCallback((localId: string, post: Post | null) => {
    setState((s) => ({
      ...s,
      posts: post ? s.posts.map((p) => (p.id === localId ? post : p)) : s.posts.filter((p) => p.id !== localId),
    }))
  }, [])

  const visible = useMemo(() => {
    const hiddenA = new Set(hiddenAuthors)
    const hiddenP = new Set(hiddenPosts)
    return state.posts.filter((p) => !hiddenA.has(p.author.id) && !hiddenP.has(p.id))
  }, [state.posts, hiddenAuthors, hiddenPosts])

  return {
    posts: visible,
    firstPage: state.firstPage,
    loading: state.loading,
    error: state.error,
    hasMore: state.cursor !== null,
    loadNext: () => loadMore(stateRef.current.cursor),
    prepend,
    settle,
    retry: () => loadMore(state.cursor),
    newCount: state.newCount,
    clearNew,
    rememberPosition,
  }
}

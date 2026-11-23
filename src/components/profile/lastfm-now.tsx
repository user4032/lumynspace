"use client"

import { useEffect, useState, type ReactNode } from "react"
import { useT } from "@/lib/i18n/context"
import { MusicNowCard } from "./music-now-card"

type Track = { title: string; artist: string; url?: string; image?: string | null; since: number; durationMs: number; playCount: number }
type State = { track: Track | null; now: number }

const POLL_MS = 30_000

export function formatElapsed(seconds: number) {
  const safe = Math.max(0, Math.floor(seconds))
  const hours = Math.floor(safe / 3600)
  const minutes = Math.floor((safe % 3600) / 60)
  const rest = safe % 60
  return hours
    ? `${hours}:${String(minutes).padStart(2, "0")}:${String(rest).padStart(2, "0")}`
    : `${minutes}:${String(rest).padStart(2, "0")}`
}

export function LastfmNow({ handle, fallback }: { handle: string; fallback?: ReactNode }) {
  const t = useT()
  const [state, setState] = useState<State>({ track: null, now: 0 })

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const res = await fetch(`/api/lastfm/now?u=${encodeURIComponent(handle)}`, { cache: "no-store" })
        if (!res.ok) throw new Error(String(res.status))
        const d = await res.json()
        if (cancelled) return
        setState(prev => {
          if (!d.playing || typeof d.title !== "string") return { ...prev, track: null }
          const same = Boolean(
            prev.track && prev.track.url === d.url && prev.track.title === d.title && prev.track.artist === d.artist
          )
          const stamp = Date.now()
          return {
            now: same ? prev.now : stamp,
            track: {
              title: d.title,
              artist: typeof d.artist === "string" ? d.artist : "",
              url: typeof d.url === "string" ? d.url : undefined,
              image: typeof d.image === "string" ? d.image : null,
              since: same ? prev.track!.since : stamp,
              durationMs: typeof d.durationMs === "number" ? d.durationMs : 0,
              playCount: typeof d.playCount === "number" ? d.playCount : 0,
            },
          }
        })
      } catch {
        if (!cancelled) setState(prev => ({ ...prev, track: null }))
      }
    }
    void load()
    const id = setInterval(load, POLL_MS)
    return () => {
      cancelled = true
      clearInterval(id)
    }
  }, [handle])

  const since = state.track?.since
  useEffect(() => {
    if (!since) return
    const id = setInterval(() => setState(prev => ({ ...prev, now: Date.now() })), 1000)
    return () => clearInterval(id)
  }, [since])

  if (!state.track) return <>{fallback ?? null}</>

  const duration = Math.floor(state.track.durationMs / 1000)
  const elapsed = Math.max(0, Math.floor((state.now - state.track.since) / 1000))
  const position = duration ? Math.min(elapsed, duration) : elapsed
  const progressLabel = t("profile.music.progress")
  const playCount = state.track.playCount

  return (
    <MusicNowCard
      title={state.track.title}
      artist={state.track.artist}
      image={state.track.image}
      href={state.track.url}
      time={duration ? `${formatElapsed(position)} / ${formatElapsed(duration)}` : undefined}
      plays={playCount ? `${playCount}×` : undefined}
      playsLabel={playCount ? t("profile.music.plays", { count: playCount }) : undefined}
      progress={duration ? (position / duration) * 100 : undefined}
      progressLabel={progressLabel}
    />
  )
}

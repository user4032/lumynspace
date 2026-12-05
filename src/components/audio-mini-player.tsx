"use client"

import { useEffect, useRef, useState } from "react"
import { usePathname } from "next/navigation"
import { Pause, Play, X } from "lucide-react"
import { cn } from "@/lib/utils"
import { useT } from "@/lib/i18n/context"
import { useAudioPlayback } from "./audio-playback"
import { AudioArtwork } from "./audio-card"
import { AudioControls } from "./audio-controls"

export function AudioMiniPlayer({ floating = false, mobileHeader = false }: { floating?: boolean; mobileHeader?: boolean }) {
  const pathname = usePathname()
  const t = useT()
  const { state, toggle, stop, seek, setVolume } = useAudioPlayback()
  const [expandedKey, setExpandedKey] = useState<string | null>(null)
  const panel = useRef<HTMLElement>(null)
  const { track, playing } = state
  const key = `${pathname}:${track?.id}`
  const expanded = expandedKey === key
  useEffect(() => {
    if (!mobileHeader || !track || !panel.current) return
    const root = panel.current
    const controls = root.querySelector<HTMLElement>("[data-audio-controls]")
    if (!controls) return
    const measure = () => root.style.setProperty("--audio-panel-height", `${controls.offsetHeight}px`)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(controls)
    return () => observer.disconnect()
  }, [mobileHeader, track])
  useEffect(() => {
    if (!expanded) return
    const closeOutside = (event: Event) => {
      if (event.target instanceof Node && !panel.current?.contains(event.target)) setExpandedKey(null)
    }
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") setExpandedKey(null) }
    document.addEventListener("pointerdown", closeOutside, true)
    document.addEventListener("scroll", closeOutside, true)
    document.addEventListener("touchmove", closeOutside, { capture: true, passive: true })
    document.addEventListener("keydown", escape)
    return () => {
      document.removeEventListener("pointerdown", closeOutside, true)
      document.removeEventListener("scroll", closeOutside, true)
      document.removeEventListener("touchmove", closeOutside, true)
      document.removeEventListener("keydown", escape)
    }
  }, [expanded])
  const inSettings = pathname === "/settings" || pathname?.startsWith("/settings/")
  if (!track || (!mobileHeader && !inSettings && (pathname === track.origin || (pathname && track.routes?.includes(pathname))))) return null

  return (
    <aside
      ref={panel}
      data-audio-mini={mobileHeader ? "header" : floating ? "floating" : "sidebar"}
      data-expanded={expanded}
      aria-label={t("audio.player")}
      className={cn("audio-compact min-w-0 rounded-xl border bg-card p-1.5 shadow-sm", floating && "audio-mini-floating", mobileHeader && "audio-mini-header")}
    >
      <div className="flex min-w-0 items-center gap-1">
      <button type="button" onClick={toggle} aria-label={t(playing ? "audio.pause" : "audio.play")} className="relative shrink-0 overflow-hidden rounded-md focus-visible:ring-2">
          <AudioArtwork cover={track.cover} className="size-8" />
          <span className="absolute inset-0 grid place-items-center bg-black/40 text-white" aria-hidden>
            {playing ? <Pause className="size-3 fill-current" /> : <Play className="size-3 fill-current" />}
          </span>
      </button>
      <button type="button" onClick={() => setExpandedKey(expanded ? null : key)} aria-expanded={expanded} className="min-w-0 flex-1 rounded-md px-1 text-left focus-visible:ring-2">
          <span className="block truncate text-xs font-medium">{track.title}</span>
          <span className="block truncate text-[11px] text-muted-foreground">{track.artist || t(state.failed ? "audio.failed" : playing ? "audio.playing" : "audio.paused")}</span>
      </button>
      <button type="button" aria-label={t("audio.stop")} onClick={stop} className="grid size-7 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-2">
        <X className="size-4" />
      </button>
      </div>
      <div className="audio-compact-details"><div className="min-h-0 overflow-hidden"><AudioControls time={state.time} duration={state.duration} volume={state.volume} seek={seek} setVolume={setVolume} /></div></div>
    </aside>
  )
}

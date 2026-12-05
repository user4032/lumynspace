"use client"

import { Music2, Pause, Play, Volume2 } from "lucide-react"
import { useEffect } from "react"
import { cn } from "@/lib/utils"
import { useT } from "@/lib/i18n/context"
import { useAudioPlayback } from "./audio-playback"
import { AudioControls } from "./audio-controls"

export function AudioArtwork({ cover, className }: { cover?: string; className?: string }) {
  return cover ? (
    // eslint-disable-next-line @next/next/no-img-element -- private and local cover URLs
    <img src={cover} alt="" className={cn("size-10 shrink-0 rounded-md object-cover", className)} />
  ) : (
    <span className={cn("grid size-10 shrink-0 place-items-center rounded-md bg-muted text-muted-foreground", className)}>
      <Music2 className="size-4" aria-hidden />
    </span>
  )
}

function clock(seconds: number) {
  const total = Math.max(0, Math.floor(seconds))
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`
}

export function AudioCard({ src, title, artist, cover, className, trackId, routes, variant = "card" }: {
  src?: string
  title: string
  artist?: string
  cover?: string
  className?: string
  trackId?: string
  routes?: readonly string[]
  variant?: "card" | "status"
}) {
  const t = useT()
  const { state, start, toggle, seek, setVolume, updateMetadata } = useAudioPlayback()
  const id = trackId ?? src
  const active = !!state.track && ((!!id && state.track.id === id) || (!!src && state.track.src === src))
  const playing = active && state.playing
  const time = active ? state.time : 0
  const duration = active ? state.duration : 0
  const activeTrackId = active ? state.track?.id : undefined
  useEffect(() => {
    if (activeTrackId) updateMetadata(activeTrackId, { title, artist, cover })
  }, [activeTrackId, title, artist, cover, updateMetadata])
  const play = () => {
    if (src && id && (!active || state.failed)) start({ id, src, title, artist, cover, origin: window.location.pathname, routes })
    else if (active) toggle()
  }
  if (variant === "status") return <div role="group" aria-label={title} data-audio-card data-audio-status className={cn("audio-compact audio-profile-status profile-widget-card relative isolate min-w-0 self-start overflow-hidden", className)} onClick={event => event.stopPropagation()}>
    <div className="flex min-h-28 items-center">
      <div className="music-now-art" aria-hidden>
        <AudioArtwork cover={cover} className="music-now-art-img size-full rounded-none" />
        <span className="music-now-art-fade" />
      </div>
      <button type="button" onClick={play} disabled={!src && !active} aria-pressed={playing} aria-label={t(playing ? "audio.pause" : "audio.play")} className="absolute top-0 left-0 z-10 grid h-28 w-[40%] place-items-center rounded-l-2xl focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:opacity-40">
        <span data-audio-status-play className="grid size-10 place-items-center rounded-full bg-black/60 text-white transition-opacity motion-reduce:transition-none">
          {playing ? <Pause className="size-4 fill-current" /> : <Play className="size-4 fill-current" />}
        </span>
      </button>
      <div className="music-now-content">
        {artist && <p data-audio-artist className="truncate text-[11px] text-muted-foreground">{artist}</p>}
        <span role="status" className="sr-only">{active ? t(state.failed ? "audio.failed" : playing ? "audio.playing" : "audio.paused") : ""}</span>
        <p className="music-now-title">{title}</p>
        {active && <p className="mt-2 text-[10px] tabular-nums text-muted-foreground">{clock(time)} / {clock(duration)}</p>}
      </div>
    </div>
    <div className="audio-compact-details audio-profile-controls relative"><div className="min-h-0 overflow-hidden"><div className="px-3 pb-2"><AudioControls time={time} duration={duration} volume={state.volume} seek={seek} setVolume={setVolume} /></div></div></div>
  </div>
  return (
    <div role="group" aria-label={title} data-audio-card className={cn("min-w-0 rounded-xl border bg-card p-3 text-card-foreground", className)} onClick={event => event.stopPropagation()}>
      <div className="flex items-center gap-3">
        <AudioArtwork cover={cover} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{title}</p>
          {artist && <p className="truncate text-xs text-muted-foreground">{artist}</p>}
          <span className="mt-0.5 block text-xs tabular-nums text-muted-foreground" role="status">{active && <>{t(playing ? "audio.playing" : "audio.paused")} · </>}{clock(time)}{duration > 0 ? ` / ${clock(duration)}` : ""}</span>
        </div>
        <button
          type="button"
          className="grid size-10 shrink-0 place-items-center rounded-full bg-foreground text-background transition-opacity hover:opacity-80 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-40"
          aria-label={t(playing ? "audio.pause" : "audio.play")}
          disabled={!src && !active}
          onClick={play}
        >
          {playing ? <Pause className="size-4 fill-current" /> : <Play className="ml-0.5 size-4 fill-current" />}
        </button>
      </div>
      <div className="mt-2 flex items-center gap-2.5">
        <input
          type="range" min={0} max={duration || 1} step={0.1}
          value={Math.min(time, duration || 1)} disabled={!duration}
          onChange={event => seek(event.currentTarget.valueAsNumber)}
          aria-label={t("audio.seek")}
          aria-valuetext={duration ? `${clock(time)} / ${clock(duration)}` : undefined}
          className="h-6 min-w-0 flex-1 cursor-pointer accent-foreground focus-visible:outline-2 disabled:cursor-default disabled:opacity-40"
        />
        <label data-audio-volume className="flex items-center gap-2">
        <Volume2 className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
        <input type="range" min={0} max={1} step={0.05} value={state.volume}
          aria-label={t("audio.volume")} onChange={event => setVolume(event.currentTarget.valueAsNumber)}
          className="h-6 w-11 shrink-0 cursor-pointer accent-foreground focus-visible:outline-2" />
        </label>
      </div>
      {(!src || (active && state.failed)) && <p role="status" className="mt-1 text-xs text-muted-foreground">{t(!src ? "common.loading" : "audio.failed")}</p>}
    </div>
  )
}

"use client"

import { Volume2 } from "lucide-react"
import { useT } from "@/lib/i18n/context"

export function audioClock(seconds: number) {
  const total = Math.max(0, Math.floor(seconds))
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`
}

export function AudioControls({ time, duration, volume, seek, setVolume }: {
  time: number; duration: number; volume: number
  seek: (value: number) => void; setVolume: (value: number) => void
}) {
  const t = useT()
  return <div data-audio-controls className="grid min-w-0 grid-cols-1 gap-1 pt-2">
    <div className="flex items-center justify-between text-[10px] tabular-nums text-muted-foreground" aria-hidden>
      <span>{audioClock(time)}</span><span>{audioClock(duration)}</span>
    </div>
    <input type="range" min={0} max={duration || 1} step={0.1} value={Math.min(time, duration || 1)} disabled={!duration}
      onChange={event => seek(event.currentTarget.valueAsNumber)} aria-label={t("audio.seek")} aria-valuetext={`${audioClock(time)} / ${audioClock(duration)}`}
      style={{ background: `linear-gradient(to right, var(--foreground) ${duration ? time / duration * 100 : 0}%, var(--border) 0)` }}
      className="audio-range w-full min-w-0 focus-visible:outline-2 disabled:cursor-default disabled:opacity-40" />
    <label data-audio-volume className="flex min-w-0 items-center gap-2 text-muted-foreground">
      <Volume2 className="size-3.5 shrink-0" aria-hidden />
      <input type="range" min={0} max={1} step={0.05} value={volume} aria-label={t("audio.volume")}
        onChange={event => setVolume(event.currentTarget.valueAsNumber)} style={{ background: `linear-gradient(to right, var(--foreground) ${volume * 100}%, var(--border) 0)` }} className="audio-range w-0 min-w-0 flex-1 focus-visible:outline-2" />
      <span className="w-7 shrink-0 text-right text-[10px] tabular-nums" aria-hidden>{Math.round(volume * 100)}%</span>
    </label>
  </div>
}

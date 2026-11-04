"use client"

import { useEffect, useLayoutEffect, useRef } from "react"
import { Volume2, VolumeX } from "lucide-react"

export type ClipAudio = { muted: boolean; volume: number }

export function ClipAudioControls({ audio, onChange }: { audio: ClipAudio; onChange: (next: ClipAudio) => void }) {
  const silent = audio.muted || audio.volume === 0
  return <div className="absolute top-3 right-3 z-20 flex items-center gap-2 rounded-full bg-black/50 p-1.5 pr-3 text-white backdrop-blur">
    <button type="button" aria-label={silent ? "Увімкнути звук усіх кліпів" : "Вимкнути звук усіх кліпів"} aria-pressed={!silent}
      onClick={() => onChange(silent ? { muted: false, volume: audio.volume || 0.6 } : { ...audio, muted: true })}
      className="grid size-8 place-items-center rounded-full outline-none transition-colors hover:bg-white/15 focus-visible:ring-2 focus-visible:ring-white">
      {silent ? <VolumeX className="size-4.5" /> : <Volume2 className="size-4.5" />}
    </button>
    <input type="range" aria-label="Гучність усіх кліпів" aria-valuetext={`${Math.round((silent ? 0 : audio.volume) * 100)}%`}
      min={0} max={1} step={0.05} value={silent ? 0 : audio.volume}
      onChange={event => { const volume = Math.min(1, Math.max(0, Number(event.target.value))); onChange({ volume, muted: volume === 0 }) }}
      className="h-8 w-24 cursor-pointer accent-white" />
  </div>
}

/** Every clip receives the feed's shared audio state; only visible media plays. */
export function ClipMedia({ src, preload, audio, autoplay = true }: { src: string; preload: "auto" | "metadata"; audio: ClipAudio; autoplay?: boolean }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const backgroundRef = useRef<HTMLVideoElement>(null)
  useLayoutEffect(() => {
    if (videoRef.current) videoRef.current.volume = audio.volume
  }, [audio.volume])
  useEffect(() => {
    const video = videoRef.current, background = backgroundRef.current
    if (!video) return
    if (!autoplay) { video.pause(); background?.pause() }
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting && entry.intersectionRatio > 0.6 && autoplay) {
          void video.play().catch(() => undefined)
          void background?.play().catch(() => undefined)
        } else { video.pause(); background?.pause() }
      }
    }, { threshold: [0, 0.6, 1] })
    observer.observe(video)
    return () => { observer.disconnect(); video.pause(); background?.pause() }
  }, [src,autoplay])
  return <>
    <video ref={backgroundRef} src={src} muted loop playsInline preload="metadata" aria-hidden
      className="absolute inset-0 size-full scale-110 object-cover blur-2xl brightness-[0.35] saturate-150" />
    <video ref={videoRef} src={src} muted={audio.muted} loop playsInline preload={preload} controls={!autoplay}
      onClick={autoplay ? () => { const video = videoRef.current; if (video?.paused) void video.play().catch(() => undefined); else video?.pause() } : undefined}
      className="relative h-full w-full cursor-pointer object-contain" />
  </>
}

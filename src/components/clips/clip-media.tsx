"use client"

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"
import { Pause, Play, Volume2, VolumeX } from "lucide-react"
import { cn } from "@/lib/utils"

export type ClipAudio = { muted: boolean; volume: number }

const fmt = (seconds: number) => Number.isFinite(seconds)
  ? `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`
  : "0:00"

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

export function ClipMedia({ src, preload, audio, autoplay = true }: { src: string; preload: "auto" | "metadata"; audio: ClipAudio; autoplay?: boolean }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const backgroundRef = useRef<HTMLVideoElement>(null)
  const barRef = useRef<HTMLDivElement>(null)
  const visibleRef = useRef(true)
  const frameRef = useRef<number | null>(null)
  const [playing, setPlaying] = useState(false)
  const [time, setTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [buffered, setBuffered] = useState(0)

  useLayoutEffect(() => {
    if (videoRef.current) videoRef.current.volume = audio.volume
  }, [audio.volume])

  const alignBackground = useCallback((currentTime: number) => {
    const background = backgroundRef.current
    if (!background || Math.abs(background.currentTime - currentTime) <= 0.35) return
    try { background.currentTime = currentTime } catch { /* media not seekable yet */ }
  }, [])

  const setBackgroundPlaying = useCallback((shouldPlay: boolean) => {
    const background = backgroundRef.current
    if (!background) return
    if (shouldPlay) void background.play().catch(() => undefined)
    else background.pause()
  }, [])

  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    visibleRef.current = true
    if (!autoplay) { video.pause(); setBackgroundPlaying(false) }
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        const visible = entry.isIntersecting && entry.intersectionRatio > 0.6
        visibleRef.current = visible
        if (visible && autoplay) {
          void video.play().catch(() => undefined)
          setBackgroundPlaying(true)
        } else {
          video.pause()
          setBackgroundPlaying(false)
        }
      }
    }, { threshold: [0, 0.6, 1] })
    observer.observe(video)
    return () => { observer.disconnect(); video.pause(); setBackgroundPlaying(false) }
  }, [src, autoplay, setBackgroundPlaying])

  const seekTo = (clientX: number) => {
    const video = videoRef.current, bar = barRef.current
    if (!video || !bar || !duration) return
    const rect = bar.getBoundingClientRect()
    const ratio = rect.width ? Math.min(Math.max((clientX - rect.left) / rect.width, 0), 1) : 0
    video.currentTime = ratio * duration
    setTime(video.currentTime)
    alignBackground(video.currentTime)
  }

  useEffect(() => {
    if (!playing) return
    const tick = () => {
      const video = videoRef.current
      if (!video) return
      setTime(video.currentTime)
      alignBackground(video.currentTime)
      frameRef.current = requestAnimationFrame(tick)
    }
    frameRef.current = requestAnimationFrame(tick)
    return () => {
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current)
      frameRef.current = null
    }
  }, [playing, alignBackground])

  const toggle = () => {
    const video = videoRef.current
    if (!video) return
    if (video.paused) void video.play().catch(() => undefined)
    else video.pause()
  }

  const onPlay = () => {
    const video = videoRef.current
    if (!video || !visibleRef.current) { video?.pause(); return }
    setPlaying(true)
    alignBackground(video.currentTime)
    setBackgroundPlaying(true)
  }

  const onPause = () => {
    setPlaying(false)
    setBackgroundPlaying(false)
  }

  const onKey = (event: React.KeyboardEvent) => {
    const video = videoRef.current
    if (!video) return
    const step = event.shiftKey ? 10 : 5
    if (event.key === "ArrowRight") {
      event.preventDefault()
      video.currentTime = Math.min(video.currentTime + step, duration)
    } else if (event.key === "ArrowLeft") {
      event.preventDefault()
      video.currentTime = Math.max(video.currentTime - step, 0)
    } else if (event.key === " " || event.key === "k") {
      event.preventDefault()
      toggle()
      return
    } else return
    setTime(video.currentTime)
    alignBackground(video.currentTime)
  }

  const progress = duration ? Math.min((time / duration) * 100, 100) : 0

  return <div className="group/clip relative size-full">
    <video ref={backgroundRef} src={src} muted loop playsInline preload="metadata" aria-hidden
      className="absolute inset-0 size-full scale-110 object-cover blur-2xl brightness-[0.35] saturate-150" />
    <video ref={videoRef} src={src} muted={audio.muted} loop playsInline preload={preload} controls={!autoplay}
      onClick={autoplay ? toggle : undefined}
      onPlay={onPlay}
      onPause={onPause}
      onTimeUpdate={event => { setTime(event.currentTarget.currentTime); alignBackground(event.currentTarget.currentTime) }}
      onSeeked={event => alignBackground(event.currentTarget.currentTime)}
      onLoadedMetadata={event => { setDuration(Number.isFinite(event.currentTarget.duration) ? event.currentTarget.duration : 0) }}
      onProgress={event => {
        const video = event.currentTarget
        if (video.buffered.length) setBuffered(video.buffered.end(video.buffered.length - 1))
      }}
      className="relative h-full w-full cursor-pointer object-contain" />

    {autoplay && <div
      className={cn(
        "absolute left-4 right-20 bottom-[calc(5rem+var(--mobile-nav-space))] z-30 rounded-xl border border-white/10 bg-black/55 px-2 py-1.5 text-white shadow-lg backdrop-blur-md transition-opacity hover:opacity-100 focus-within:opacity-100 md:right-24 md:bottom-24",
        playing ? "opacity-90" : "opacity-100",
      )}
      onClick={event => event.stopPropagation()}
    >
      <div
        ref={barRef}
        role="slider"
        aria-label="Перемотування кліпу"
        aria-valuemin={0}
        aria-valuemax={Math.round(duration)}
        aria-valuenow={Math.round(time)}
        aria-valuetext={`${fmt(time)} / ${fmt(duration)}`}
        tabIndex={0}
        onKeyDown={onKey}
        onPointerDown={event => {
          try { event.currentTarget.setPointerCapture?.(event.pointerId) } catch { /* pointer capture is optional */ }
          seekTo(event.clientX)
        }}
        onPointerMove={event => { if (event.buttons) seekTo(event.clientX) }}
        onPointerUp={event => { try { event.currentTarget.releasePointerCapture?.(event.pointerId) } catch { /* noop */ } }}
        className="group/bar relative h-3 cursor-pointer touch-none outline-none focus-visible:ring-2 focus-visible:ring-white/70"
      >
        <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 overflow-hidden rounded-full bg-white/20 transition-[height] group-hover/bar:h-1.5">
          <div className="h-full rounded-full bg-white/30" style={{ width: duration ? `${(buffered / duration) * 100}%` : 0 }} />
        </div>
        <div className="absolute top-1/2 left-0 h-1 -translate-y-1/2 rounded-full bg-white transition-[height,width] duration-100 ease-linear group-hover/bar:h-1.5" style={{ width: `${progress}%` }} />
        <div className="absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white opacity-90 shadow transition-[left,opacity] duration-100 ease-linear group-hover/bar:opacity-100" style={{ left: `${progress}%` }} />
      </div>
      <div className="mt-1 flex items-center gap-1 text-[11px] tabular-nums">
        <button type="button" onClick={toggle} aria-label={playing ? "Пауза" : "Відтворити"} className="grid size-6 place-items-center rounded-md hover:bg-white/15">
          {playing ? <Pause className="size-3.5 fill-current" /> : <Play className="size-3.5 fill-current" />}
        </button>
        <span className="text-white/75">{fmt(time)} <span className="text-white/35">/</span> {fmt(duration)}</span>
      </div>
    </div>}
  </div>
}

"use client"

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"
import type { ComponentType } from "react"
import { Pause, Play, Volume2, VolumeX } from "lucide-react"
import { cn } from "@/lib/utils"
import { VIDEO_LIMIT } from "@/lib/storage"

export type ClipAudio = { muted: boolean; volume: number }
export type ClipMediaControls = {
  time: number
  duration: number
  progress: number
  buffered: number
  playing: boolean
  seekStatus: "loading" | "unavailable" | null
  toggle: () => void
  seekToRatio: (ratio: number) => void
}

export const formatClipTime = (seconds: number) => Number.isFinite(seconds)
  ? `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`
  : "0:00"

export function ClipSeekBar({ controls }: { controls: ClipMediaControls }) {
  const pointer = useRef<number | null>(null)
  const seekFromPointer = (event: React.PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect()
    controls.seekToRatio(rect.width ? (event.clientX - rect.left) / rect.width : 0)
  }
  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (!controls.duration) return
    const step = event.shiftKey ? 10 : 5
    if (event.key === "ArrowRight") controls.seekToRatio((controls.time + step) / controls.duration)
    else if (event.key === "ArrowLeft") controls.seekToRatio((controls.time - step) / controls.duration)
    else if (event.key === "Home") controls.seekToRatio(0)
    else if (event.key === "End") controls.seekToRatio(1)
    else return
    event.preventDefault()
  }

  return (
    <div onClick={event => event.stopPropagation()}>
      <div
        role="slider"
        aria-label="Перемотування кліпу"
        aria-valuemin={0}
        aria-valuemax={Math.round(controls.duration)}
        aria-valuenow={Math.round(controls.time)}
        aria-valuetext={`${formatClipTime(controls.time)} / ${controls.duration ? formatClipTime(controls.duration) : "—"}`}
        tabIndex={0}
        onKeyDown={onKeyDown}
        onPointerDown={event => {
          if (event.button !== 0 || pointer.current !== null) return
          pointer.current = event.pointerId
          try { event.currentTarget.setPointerCapture(event.pointerId) } catch { /* pointer capture is optional */ }
          seekFromPointer(event)
        }}
        onPointerMove={event => { if (pointer.current !== null && pointer.current === event.pointerId) seekFromPointer(event) }}
        onPointerUp={event => {
          if (pointer.current === null || pointer.current !== event.pointerId) return
          seekFromPointer(event)
          pointer.current = null
          try { event.currentTarget.releasePointerCapture(event.pointerId) } catch { /* pointer capture is optional */ }
        }}
        onPointerCancel={() => { pointer.current = null }}
        onLostPointerCapture={() => { pointer.current = null }}
        className="group/bar relative h-4 cursor-pointer touch-none outline-none focus-visible:ring-2 focus-visible:ring-white/70"
      >
        <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 overflow-hidden rounded-full bg-white/20 transition-[height] group-hover/bar:h-1.5">
          <div className="h-full rounded-full bg-white/30" style={{ width: `${controls.buffered}%` }} />
        </div>
        <div className="absolute top-1/2 left-0 h-1 -translate-y-1/2 rounded-full bg-white transition-[height] duration-100 group-hover/bar:h-1.5" style={{ width: `${controls.progress}%` }} />
        <div className="absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white opacity-90 shadow transition-opacity duration-100 group-hover/bar:opacity-100" style={{ left: `${controls.progress}%` }} />
      </div>
      <div className="mt-1 flex items-center gap-1 text-[11px] tabular-nums">
        <button type="button" onClick={controls.toggle} aria-label={controls.playing ? "Пауза" : "Відтворити"} className="grid size-6 place-items-center rounded-md hover:bg-white/15">
          {controls.playing ? <Pause className="size-3.5 fill-current" /> : <Play className="size-3.5 fill-current" />}
        </button>
        <span className="text-white/75">{formatClipTime(controls.time)} <span className="text-white/35">/</span> {controls.duration ? formatClipTime(controls.duration) : "—"}</span>
        {controls.seekStatus && <span role="status" className="ml-1 text-white/70">{controls.seekStatus === "loading" ? "Готуємо перемотування…" : "Не вдалося перемотати. Спробуйте ще раз."}</span>}
      </div>
    </div>
  )
}

const emptyTimeline = { start: 0, end: 0 }

function readTimeline(video: HTMLVideoElement) {
  if (Number.isFinite(video.duration) && video.duration > 0) return { start: 0, end: video.duration }
  const ranges = video.seekable
  if (ranges.length) {
    const start = ranges.start(0)
    const end = ranges.end(ranges.length - 1)
    if (Number.isFinite(start) && Number.isFinite(end) && end > start) return { start, end }
  }
  return video.ended && Number.isFinite(video.currentTime) && video.currentTime > 0
    ? { start: 0, end: video.currentTime }
    : emptyTimeline
}

async function downloadClip(src: string, signal: AbortSignal) {
  const response = await fetch(src, { signal })
  if (response.status !== 200 || !response.body || Number(response.headers.get("content-length")) > VIDEO_LIMIT) throw new Error("Clip download failed")
  const reader = response.body.getReader()
  const parts: BlobPart[] = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > VIDEO_LIMIT) {
      await reader.cancel()
      throw new Error("Clip is too large")
    }
    parts.push(value.slice())
  }
  if (!size) throw new Error("Empty clip")
  return new Blob(parts, { type: response.headers.get("content-type") || "video/mp4" })
}

export function ClipAudioControls({ audio, onChange, className }: { audio: ClipAudio; onChange: (next: ClipAudio) => void; className?: string }) {
  const silent = audio.muted || audio.volume === 0
  return <div className={cn("absolute top-3 right-3 z-20 flex items-center gap-2 rounded-full bg-black/50 p-1.5 pr-3 text-white backdrop-blur", className)}>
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

export function ClipMedia<FooterData>({ src, preload, audio, autoplay = true, embedded = false, footerData, renderFooter }: {
  src: string
  preload: "auto" | "metadata"
  audio: ClipAudio
  autoplay?: boolean
  embedded?: boolean
  footerData: FooterData
  renderFooter: ComponentType<{ controls: ClipMediaControls; data: FooterData }>
}) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const backgroundRef = useRef<HTMLVideoElement>(null)
  const visibleRef = useRef(true)
  const frameRef = useRef<number | null>(null)
  const [playing, setPlaying] = useState(false)
  const [time, setTime] = useState(0)
  const [timeline, setTimeline] = useState(emptyTimeline)
  const [buffered, setBuffered] = useState(0)
  const [seekStatus, setSeekStatus] = useState<ClipMediaControls["seekStatus"]>(null)
  const [localSrc, setLocalSrc] = useState<string | null>(null)
  const pendingSeek = useRef<number | null>(null)
  const download = useRef<AbortController | null>(null)
  const resumeAfterSeek = useRef(false)

  useEffect(() => () => { download.current?.abort() }, [])
  useEffect(() => () => { if (localSrc) URL.revokeObjectURL(localSrc) }, [localSrc])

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

  const loadSeekableCopy = async (video: HTMLVideoElement) => {
    if (download.current) return
    if (localSrc) { setSeekStatus("unavailable"); return }
    const controller = new AbortController()
    download.current = controller
    setSeekStatus("loading")
    try {
      const blob = await downloadClip(src, controller.signal)
      if (controller.signal.aborted) return
      resumeAfterSeek.current = !video.paused
      setLocalSrc(URL.createObjectURL(blob))
    } catch {
      if (!controller.signal.aborted) { pendingSeek.current = null; setSeekStatus("unavailable") }
    } finally {
      if (download.current === controller) download.current = null
    }
  }

  const applyPendingSeek = (video: HTMLVideoElement, range: typeof emptyTimeline) => {
    const ratio = pendingSeek.current
    if (ratio === null) return
    if (range.end <= range.start) {
      if (video.readyState >= 2) void loadSeekableCopy(video)
      return
    }
    const target = range.start + ratio * (range.end - range.start)
    const ranges = video.seekable
    if (!localSrc && video.readyState >= 1 &&
      !Array.from({ length: ranges.length }, (_, i) => target >= ranges.start(i) && target <= ranges.end(i) + 0.05).some(Boolean)) {
      void loadSeekableCopy(video)
      return
    }
    try {
      video.currentTime = target
      pendingSeek.current = null
      setTime(video.currentTime)
      alignBackground(video.currentTime)
      setSeekStatus(null)
      if (resumeAfterSeek.current) {
        resumeAfterSeek.current = false
        if (visibleRef.current) void video.play().catch(() => {})
      }
    } catch {
      void loadSeekableCopy(video)
    }
  }

  const updateTimeline = (video: HTMLVideoElement) => {
    const range = readTimeline(video)
    setTimeline(previous => range.end > range.start && (previous.start !== range.start || previous.end !== range.end) ? range : previous)
    if (video.buffered.length) setBuffered(video.buffered.end(video.buffered.length - 1))
    applyPendingSeek(video, range.end > range.start ? range : timeline)
  }

  const seekToRatio = (ratio: number) => {
    const video = videoRef.current
    if (!video || !Number.isFinite(ratio)) return
    pendingSeek.current = Math.min(1, Math.max(0, ratio))
    video.preload = "auto"
    if (!timeline.end && !video.error) setSeekStatus("loading")
    updateTimeline(video)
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

  const duration = timeline.end - timeline.start
  const elapsed = Math.max(0, duration ? Math.min(time - timeline.start, duration) : time)
  const progress = duration ? (elapsed / duration) * 100 : 0
  const Footer = renderFooter

  return <div className="group/clip relative size-full">
    <video ref={backgroundRef} src={localSrc ?? src} muted loop playsInline preload="metadata" aria-hidden
      className="absolute inset-0 size-full scale-110 object-cover blur-2xl brightness-[0.35] saturate-150" />
    <video ref={videoRef} src={localSrc ?? src} muted={audio.muted} loop={duration > 0} playsInline preload={preload}
      onClick={autoplay ? toggle : undefined}
      onPlay={onPlay}
      onPause={onPause}
      onTimeUpdate={event => {
        setTime(event.currentTarget.currentTime)
        alignBackground(event.currentTarget.currentTime)
        if (!duration) updateTimeline(event.currentTarget)
      }}
      onSeeked={event => { setTime(event.currentTarget.currentTime); alignBackground(event.currentTarget.currentTime) }}
      onDurationChange={event => updateTimeline(event.currentTarget)}
      onLoadedMetadata={event => updateTimeline(event.currentTarget)}
      onCanPlay={event => updateTimeline(event.currentTarget)}
      onProgress={event => updateTimeline(event.currentTarget)}
      onEnded={event => {
        const video = event.currentTarget
        const wasWaitingForSeek = pendingSeek.current !== null
        updateTimeline(video)
        if (!wasWaitingForSeek && visibleRef.current && autoplay && video.currentTime > 0) {
          video.currentTime = 0
          void video.play().catch(() => {})
        }
      }}
      onError={() => { if (pendingSeek.current !== null) setSeekStatus("unavailable") }}
      className="relative h-full w-full cursor-pointer object-contain" />

    <div className={cn("absolute inset-x-0 z-30 p-4 pb-6 pr-20 text-white", embedded ? "bottom-0" : "bottom-[var(--mobile-nav-space)] md:bottom-0")}>
      <Footer data={footerData} controls={{
        time: elapsed,
        duration,
        progress,
        buffered: duration ? Math.min(Math.max(0, buffered - timeline.start) / duration * 100, 100) : 0,
        playing,
        seekStatus,
        toggle,
        seekToRatio,
      }} />
    </div>
  </div>
}

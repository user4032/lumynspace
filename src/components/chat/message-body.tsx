"use client"

import { useEffect, useRef, useState } from "react"
import { Download, FileText, Pause, Play, Volume2, VolumeX } from "lucide-react"
import type { ChatAttachment, ChatStorySnapshot } from "@/types"
import { formatBytes, LEGACY_IMAGE_RE } from "@/lib/chat-files"
import { cn } from "@/lib/utils"
import { firstProfileUrl, linkifyText } from "@/lib/link-embeds"
import { ProfileLinkPreview } from "./profile-link-preview"
import { StoryReplyCard } from "./story-reply"
import { useI18n } from "@/lib/i18n/context"
import { protectedPostMediaUrl } from "@/lib/media-path"
import { isPrivatePostMediaEnabled, SUPABASE_URL } from "@/lib/env"

/** Текст + старі «голі» посилання на фото (рендеряться як картинки) */
export function splitLegacy(content: string): { text: string; images: string[] } {
  const images = content.match(LEGACY_IMAGE_RE) ?? []
  const text = images.reduce((t, u) => t.replace(u, ""), content).trim()
  return { text, images: images.map((url) => protectedPostMediaUrl(url, SUPABASE_URL, isPrivatePostMediaEnabled)) }
}

/** Короткий опис повідомлення для цитати-відповіді. */
export function messageSummary(content: string, attachments: ChatAttachment[] = [], storyLabel = "Story"): string {
  const text = splitLegacy(content).text
  if (attachments.some((a) => a.kind === "story" && a.story)) return text ? `${storyLabel} · ${text}` : storyLabel
  return text
}

export function formatVoice(sec?: number) {
  if (!sec || sec < 0) return "0:00"
  return `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, "0")}`
}

function waveform(path: string) {
  let seed = 0
  for (let i = 0; i < path.length; i++) seed = (seed * 31 + path.charCodeAt(i)) >>> 0
  return Array.from({ length: 26 }, () => {
    seed = (seed * 1664525 + 1013904223) >>> 0
    return 4 + (seed % 19)
  })
}

function VoiceMessage({ path, src, duration: initialDuration }: { path: string; src?: string; duration?: number }) {
  const { t } = useI18n()
  const audioRef = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const [duration, setDuration] = useState(initialDuration ?? 0)
  const [rate, setRate] = useState(1)
  const [volume, setVolume] = useState(1)
  const [muted, setMuted] = useState(false)
  const bars = waveform(path)
  const progress = duration > 0 ? Math.min(1, elapsed / duration) : 0

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    const updateDuration = () => setDuration(Number.isFinite(audio.duration) ? audio.duration : initialDuration ?? 0)
    const updateTime = () => setElapsed(audio.currentTime)
    const finish = () => setPlaying(false)
    audio.addEventListener("loadedmetadata", updateDuration)
    audio.addEventListener("durationchange", updateDuration)
    audio.addEventListener("timeupdate", updateTime)
    audio.addEventListener("ended", finish)
    updateDuration()
    return () => {
      audio.removeEventListener("loadedmetadata", updateDuration)
      audio.removeEventListener("durationchange", updateDuration)
      audio.removeEventListener("timeupdate", updateTime)
      audio.removeEventListener("ended", finish)
    }
  }, [src, initialDuration])

  const togglePlayback = async () => {
    const audio = audioRef.current
    if (!audio) return
    if (audio.paused) {
      try {
        await audio.play()
        setPlaying(true)
      } catch {
        setPlaying(false)
      }
    } else {
      audio.pause()
      setPlaying(false)
    }
  }

  const seek = (clientX: number, element: HTMLElement) => {
    const audio = audioRef.current
    if (!audio || !duration) return
    const rect = element.getBoundingClientRect()
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width))
    audio.currentTime = ratio * duration
    setElapsed(audio.currentTime)
  }

  const cycleRate = () => {
    const next = rate === 1 ? 1.5 : rate === 1.5 ? 2 : rate === 2 ? 0.5 : 1
    setRate(next)
    if (audioRef.current) audioRef.current.playbackRate = next
  }

  return (
    <div role="region" aria-label={t("chat.audioLabel")} className="flex min-w-0 max-w-full items-center gap-2 rounded-full border bg-background/60 px-2.5 py-1.5 sm:gap-2.5">
      <button
        type="button"
        onClick={() => void togglePlayback()}
        aria-label={t(playing ? "chat.audioPause" : "chat.audioPlay")}
        className="grid size-8 shrink-0 place-items-center rounded-full bg-brand text-brand-foreground transition-transform hover:scale-105"
      >
        {playing ? <Pause className="size-4 fill-current" /> : <Play className="ml-0.5 size-4 fill-current" />}
      </button>
      {src ? (
        <audio ref={audioRef} src={src} preload="metadata" className="sr-only" />
      ) : (
        <span className="h-8 min-w-0 flex-1 animate-pulse rounded bg-muted" />
      )}
      {src && (
        <div
          role="slider"
          tabIndex={0}
          aria-label={t("chat.audioSeek")}
          aria-valuemin={0}
          aria-valuemax={Math.round(duration)}
          aria-valuenow={Math.round(elapsed)}
          onClick={(event) => seek(event.clientX, event.currentTarget)}
          onKeyDown={(event) => {
            const audio = audioRef.current
            if (!audio) return
            if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return
            event.preventDefault()
            if (event.key === "ArrowRight") audio.currentTime = Math.min(duration, audio.currentTime + 5)
            if (event.key === "ArrowLeft") audio.currentTime = Math.max(0, audio.currentTime - 5)
            setElapsed(audio.currentTime)
          }}
          className="flex h-8 min-w-12 flex-1 cursor-pointer items-center gap-[2px] outline-none focus-visible:ring-2 focus-visible:ring-ring/60 sm:min-w-24"
        >
          {bars.map((height, index) => (
            <span
              key={index}
              aria-hidden="true"
              className={index / bars.length < progress ? "w-1 shrink-0 rounded-full bg-brand" : "w-1 shrink-0 rounded-full bg-muted-foreground/45"}
              style={{ height }}
            />
          ))}
        </div>
      )}
      <span className="shrink-0 font-mono text-[11px] tabular-nums text-muted-foreground">{formatVoice(playing ? elapsed : duration || initialDuration)}</span>
      <button type="button" onClick={cycleRate} aria-label={t("chat.audioRate")} className="shrink-0 rounded px-1 py-1 text-[10px] font-semibold text-muted-foreground hover:bg-muted hover:text-foreground">
        {rate}×
      </button>
      <button
        type="button"
        onClick={() => {
          const audio = audioRef.current
          if (!audio) return
          audio.muted = !audio.muted
          setMuted(audio.muted)
        }}
        aria-label={t(muted ? "chat.audioUnmute" : "chat.audioMute")}
        className="grid size-7 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        {muted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
      </button>
      <label className="sr-only" htmlFor={`voice-volume-${path}`}>{t("chat.audioVolume")}</label>
      <input
        id={`voice-volume-${path}`}
        type="range"
        min="0"
        max="1"
        step="0.05"
        value={volume}
        onChange={(event) => {
          const next = Number(event.target.value)
          setVolume(next)
          if (audioRef.current) {
            audioRef.current.volume = next
            audioRef.current.muted = next === 0
          }
          setMuted(next === 0)
        }}
        className="hidden w-12 accent-brand sm:block"
      />
    </div>
  )
}

export function MessageBody({
  content,
  attachments = [],
  urls,
  mine,
  onOpenStory,
}: {
  content: string
  attachments?: ChatAttachment[]
  urls: Record<string, string>
  mine: boolean
  onOpenStory?: (story: ChatStorySnapshot) => void
}) {
  const { t } = useI18n()
  const { text, images } = splitLegacy(content)
  const stories = attachments.flatMap((a) => (a.kind === "story" && a.story ? [a.story] : []))
  const pics = [
    ...images.map((u) => ({ key: u, src: u, name: t("chat.photo"), width: undefined as number | undefined, height: undefined as number | undefined })),
    ...attachments
      .filter((a) => a.kind === "image")
      .map((a) => ({ key: a.path, src: urls[a.path], name: a.name, width: a.width, height: a.height })),
  ]
  const files = attachments.filter((a) => a.kind === "file")
  const voices = attachments.filter((a) => a.kind === "audio")
  // Discord-стиль: посилання на профіль Lumyn → картка з останнім дописом
  const profileUrl = firstProfileUrl(text)

  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      {stories.map((s) => (
        <StoryReplyCard key={s.id} story={s} mine={mine} onOpen={onOpenStory ?? (() => undefined)} />
      ))}
      {pics.length > 0 && (
        <div className={cn("grid gap-1", pics.length > 1 && "grid-cols-2")}>
          {pics.map((p) =>
            p.src ? (
            <a key={p.key} href={p.src} target="_blank" rel="noopener noreferrer" className="block overflow-hidden rounded-xl" aria-label={t("chat.imageOpen", { name: p.name })}>
                {/* eslint-disable-next-line @next/next/no-img-element -- підписані URL, змінні розміри */}
                <img
                  src={p.src}
                  alt={p.name}
                  width={p.width}
                  height={p.height}
                  loading="lazy"
                  className="max-h-80 w-full object-cover transition-opacity hover:opacity-90"
                />
              </a>
            ) : (
              <div key={p.key} className="aspect-[4/3] w-48 animate-pulse rounded-xl bg-muted" />
            ),
          )}
        </div>
      )}
      {voices.map((v) => <VoiceMessage key={v.path} path={v.path} src={urls[v.path]} duration={v.duration} />)}
      {files.map((f) => (
        <a
          key={f.path}
          href={urls[f.path] ? `${urls[f.path]}&download=${encodeURIComponent(f.name)}` : undefined}
          className={cn(
            "flex min-w-0 items-center gap-3 rounded-xl border px-3 py-2",
            mine ? "border-border/70 bg-background/60" : "bg-background",
            !urls[f.path] && "pointer-events-none opacity-60",
          )}
        >
          <FileText className="size-5 shrink-0" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium">{f.name}</span>
            <span className="block text-xs text-muted-foreground">
              {formatBytes(f.size)} · {f.mime.split("/")[1]?.toUpperCase() || t("chat.file")}
            </span>
          </span>
          <Download className="size-4 shrink-0" />
        </a>
      ))}
      {text && <LinkifiedText text={text} />}
      {profileUrl && <ProfileLinkPreview url={profileUrl} />}
    </div>
  )
}

/** Текст із клікабельними http(s)-посиланнями (відкриваються у новій вкладці). */
function LinkifiedText({ text }: { text: string }) {
  return (
    <span className="[overflow-wrap:anywhere] whitespace-pre-wrap">
      {linkifyText(text).map((part, i) =>
        part.href ? (
          <a
            key={i}
            href={part.href}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="font-medium underline decoration-current/40 underline-offset-2 transition-colors hover:decoration-current"
          >
            {part.text}
          </a>
        ) : (
          <span key={i}>{part.text}</span>
        ),
      )}
    </span>
  )
}

"use client"

import { useEffect, useRef, useState } from "react"
import { flushSync } from "react-dom"
import { Download, FileText, Pause, Play, Volume2, VolumeX } from "lucide-react"
import { toast } from "sonner"
import type { ChatAttachment, ChatStorySnapshot } from "@/types"
import { formatBytes } from "@/lib/chat-files"
import { cn } from "@/lib/utils"
import { firstPostUrl, firstProfileUrl, postIdFromUrl } from "@/lib/link-embeds"
import { RichText } from "@/components/feed/rich-text"
import { textForEmbeds } from "@/lib/article-markdown"
import { splitMessageText,messageTextSummary } from "@/lib/message-text"
import { ProfileLinkPreview } from "./profile-link-preview"
import { PostLinkPreview } from "./post-link-preview"
import { StoryReplyCard } from "./story-reply"
import { useI18n } from "@/lib/i18n/context"
import { protectedPostMediaUrl } from "@/lib/media-path"
import { isPrivatePostMediaEnabled, SUPABASE_URL } from "@/lib/env"
import { CachedDownload } from "@/components/cached-download"
import { useAudioEnvelope } from "@/lib/use-audio-envelope"
import { AudioFileCard } from "@/components/audio-file-card"
import { audioMime } from "@/lib/audio-media"
import { PhotoTrigger } from "@/components/feed/photo-trigger"
import { GifFavoriteButton } from "@/components/gif-favorite-button"
import { gifMime } from "@/lib/gif-media"
import { gifMediaIdentity } from "@/lib/saved-gif-files"

export function splitLegacy(content: string): { text: string; images: string[] } {
  const {text,images}=splitMessageText(content)
  return { text, images: images.map((url) => protectedPostMediaUrl(url, SUPABASE_URL, isPrivatePostMediaEnabled)) }
}

export function messageSummary(content: string, attachments: ChatAttachment[] = [], storyLabel = "Story"): string {
  return messageTextSummary(content,attachments,storyLabel)
}

export function formatVoice(sec?: number) {
  const seconds = Number.isFinite(sec) ? Math.max(0, Math.round(sec ?? 0)) : 0
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`
}

const validAudioDuration = (seconds?: number) => Number.isFinite(seconds) && (seconds ?? 0) > 0 ? seconds ?? 0 : 0

function VoiceMessage({ path, src, duration: initialDuration }: { path: string; src?: string; duration?: number }) {
  const { t } = useI18n()
  const audioRef = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const [metadata, setMetadata] = useState<{ src: string; duration: number } | null>(null)
  const [fallback, setFallback] = useState<{ src: string; url: string } | null>(null)
  const [recoverySource, setRecoverySource] = useState<string | null>(null)
  const pendingRecovery = useRef<AbortController | null>(null)
  const playbackAttempted = useRef(false)
  const [rate, setRate] = useState(1)
  const [volume, setVolume] = useState(1)
  const [muted, setMuted] = useState(false)
  const { ref: waveformRef, bars, duration: decodedDuration } = useAudioEnvelope(path, src)
  const actualDuration = (metadata?.src === src ? metadata?.duration : 0) || decodedDuration
  const duration = actualDuration || validAudioDuration(initialDuration)
  const visibleElapsed = duration > 0 ? Math.min(elapsed, duration) : elapsed
  const progress = duration > 0 ? visibleElapsed / duration : 0
  const playbackSource = fallback?.src === src ? fallback?.url : src
  const recovering = Boolean(src && recoverySource === src)

  useEffect(() => () => {
    pendingRecovery.current?.abort()
    pendingRecovery.current = null
    playbackAttempted.current = false
  }, [src])
  useEffect(() => () => { if (fallback) URL.revokeObjectURL(fallback.url) }, [fallback])

  const recoverPlayback = async () => {
    const audio = audioRef.current
    if (!src || !audio || pendingRecovery.current) return
    if (fallback?.src === src || audio.getAttribute("src") !== src) {
      toast.error(t("chat.audioPlaybackFailed"))
      return
    }
    const controller = new AbortController()
    pendingRecovery.current = controller
    setRecoverySource(src)
    try {
      const response = await fetch(src, { signal: controller.signal })
      if (!response.ok) throw new Error("Audio download failed")
      const blob = await response.blob()
      if (controller.signal.aborted || audioRef.current !== audio) return
      if (!blob.size) throw new Error("Empty audio")
      const url = URL.createObjectURL(blob)
      flushSync(() => setFallback({ src, url }))
      await audio.play()
    } catch {
      if (!controller.signal.aborted) toast.error(t("chat.audioPlaybackFailed"))
    } finally {
      if (pendingRecovery.current === controller) {
        pendingRecovery.current = null
        setRecoverySource(null)
      }
    }
  }

  const togglePlayback = async () => {
    const audio = audioRef.current
    if (!audio || recovering) return
    if (!audio.paused) {
      audio.pause()
      return
    }
    audio.ownerDocument.querySelector<HTMLAudioElement>("[data-audio-engine]")?.pause()
    playbackAttempted.current = true
    if (audio.ended || (actualDuration > 0 && audio.currentTime >= actualDuration)) audio.currentTime = 0
    try {
      await audio.play()
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return
      await recoverPlayback()
    }
  }

  const seek = (clientX: number, element: HTMLElement) => {
    const audio = audioRef.current
    if (!audio || !actualDuration || !audio.seekable.length) return
    const rect = element.getBoundingClientRect()
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width))
    audio.currentTime = ratio * actualDuration
    setElapsed(audio.currentTime)
  }

  const cycleRate = () => {
    const next = rate === 1 ? 1.5 : rate === 1.5 ? 2 : rate === 2 ? 0.5 : 1
    setRate(next)
    if (audioRef.current) audioRef.current.playbackRate = next
  }

  return (
    <div ref={waveformRef} role="region" aria-label={t("chat.audioLabel")} className="chat-attachment flex w-[min(100%,25rem)] min-w-0 max-w-full items-center gap-2 rounded-2xl bg-muted/65 p-3 text-foreground sm:gap-2.5">
      <button
        type="button"
        onClick={() => void togglePlayback()}
        aria-label={t(playing ? "chat.audioPause" : "chat.audioPlay")}
        disabled={!src || recovering}
        className="grid size-10 shrink-0 place-items-center rounded-full bg-foreground text-background transition-opacity hover:opacity-80 disabled:opacity-40"
      >
        {playing ? <Pause className="size-4 fill-current" /> : <Play className="ml-0.5 size-4 fill-current" />}
      </button>
      {playbackSource ? (
        <audio
          ref={audioRef}
          src={playbackSource}
          crossOrigin="anonymous"
          preload="metadata"
          className="sr-only"
          onDurationChange={event => { if (src) setMetadata({ src, duration: validAudioDuration(event.currentTarget.duration) }) }}
          onPlaying={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={event => { setPlaying(false); setElapsed(event.currentTarget.currentTime) }}
          onEmptied={() => { setPlaying(false); setElapsed(0) }}
          onTimeUpdate={event => {
            const audio = event.currentTarget
            if (!Number.isFinite(audio.duration) && actualDuration > 0 && audio.currentTime >= actualDuration) audio.pause()
            setElapsed(audio.currentTime)
          }}
          onError={() => {
            setPlaying(false)
            if (playbackAttempted.current && !pendingRecovery.current) void recoverPlayback()
          }}
        />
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
          aria-valuenow={Math.round(duration ? visibleElapsed : 0)}
          onClick={(event) => seek(event.clientX, event.currentTarget)}
          onKeyDown={(event) => {
            const audio = audioRef.current
            if (!audio || !actualDuration || !audio.seekable.length) return
            if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return
            event.preventDefault()
            if (event.key === "ArrowRight") audio.currentTime = Math.min(actualDuration, audio.currentTime + 5)
            if (event.key === "ArrowLeft") audio.currentTime = Math.max(0, audio.currentTime - 5)
            setElapsed(audio.currentTime)
          }}
          className="relative flex h-8 min-w-16 flex-1 cursor-pointer items-center gap-[2px] overflow-hidden rounded outline-none focus-visible:ring-2 focus-visible:ring-ring/60 sm:min-w-24"
        >
          {!bars.length && <span aria-hidden="true" className="h-0.5 w-full rounded bg-muted-foreground/30"><span className="block h-full bg-foreground" style={{ width: `${progress * 100}%` }}/></span>}
          {bars.map((height, index) => (
            <span
              key={index}
              aria-hidden="true"
              className={index / bars.length < progress ? "min-w-px flex-1 rounded-full bg-foreground" : "min-w-px flex-1 rounded-full bg-muted-foreground/35"}
              style={{ height: 3 + height * 25 }}
            />
          ))}
        </div>
      )}
      <span className="shrink-0 font-mono text-[11px] tabular-nums text-muted-foreground">{formatVoice(playing ? visibleElapsed : duration)}</span>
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
  audioRoutes,
  footer,
}: {
  content: string
  attachments?: ChatAttachment[]
  urls: Record<string, string>
  mine: boolean
  onOpenStory?: (story: ChatStorySnapshot) => void
  audioRoutes?: readonly string[]
  footer: React.ReactNode
}) {
  const { t } = useI18n()
  const { text, images } = splitLegacy(content)
  const stories = attachments.flatMap((a) => (a.kind === "story" && a.story ? [a.story] : []))
  const pics = [
    ...images.map((u) => ({ key: u, src: u, name: t("chat.photo"), gif: !!gifMime(undefined, u), width: undefined as number | undefined, height: undefined as number | undefined })),
    ...attachments
      .filter((a) => a.kind === "image")
      .map((a) => ({ key: a.path, src: urls[a.path], name: a.name, gif: !!gifMime(a.mime, a.name), width: a.width, height: a.height })),
  ]
  const videos = attachments.filter((a) => a.kind === "file" && a.mime.startsWith("video/"))
  const audioFiles = attachments.filter(a => a.kind === "audio" || (a.kind === "file" && audioMime(a.mime, a.name)))
  const files = attachments.filter(a => a.kind === "file" && !a.mime.startsWith("video/") && !audioFiles.includes(a))
  const profileUrl = firstProfileUrl(textForEmbeds(text))
  const postUrl = firstPostUrl(textForEmbeds(text))
  const inlineTime = Boolean(text && !attachments.length && !images.length && !profileUrl && !postUrl)
  const singleFile = !text && !images.length && attachments.length === 1 && files.length === 1
  const inlineAudioFooter = Boolean(footer && !text && audioFiles.length === attachments.length && audioFiles.length > 0 && audioFiles.every(file => !file.duration && !/^voice\./i.test(file.name)))

  return (
    <div data-message-body data-audio-caption={inlineAudioFooter || undefined} className="relative flex min-w-0 flex-col gap-1.5">
      {stories.map((s) => (
        <StoryReplyCard key={s.id} story={s} mine={mine} onOpen={onOpenStory ?? (() => undefined)} />
      ))}
      {pics.length > 0 && (
        <div className={cn("grid gap-1", pics.length > 1 && "grid-cols-2")}>
          {pics.map((p) =>
            p.src ? (
            <div key={p.key} className="group/gif relative w-fit max-w-full">
            {p.gif && <GifFavoriteButton src={p.src} identity={`chat:${gifMediaIdentity(p.key)}`} title={p.name} width={p.width} height={p.height} className="opacity-0 group-hover/gif:opacity-100 [@media(hover:none)]:opacity-100" />}
            <PhotoTrigger src={p.src} name={p.name} className="block w-fit max-w-full cursor-zoom-in overflow-hidden rounded-xl">
                {/* eslint-disable-next-line @next/next/no-img-element -- підписані URL, змінні розміри */}
                <img
                  src={p.src}
                  alt={p.name}
                  width={p.width}
                  height={p.height}
                  loading="lazy"
                  className="chat-message-image h-auto max-h-[420px] w-auto max-w-full object-contain transition-opacity hover:opacity-90"
                />
              </PhotoTrigger>
              </div>
            ) : (
              <div key={p.key} className="aspect-[4/3] w-48 animate-pulse rounded-xl bg-muted" />
            ),
          )}
        </div>
      )}
      {audioFiles.map((file, index) => file.kind === "audio" && (file.duration || /^voice\./i.test(file.name))
        ? <VoiceMessage key={file.path} path={file.path} src={urls[file.path]} duration={file.duration} />
        : <AudioFileCard key={file.path} trackId={`chat:${file.path}`} routes={audioRoutes} src={urls[file.path]} name={file.name} className={cn("w-68 max-w-full", inlineAudioFooter && index === audioFiles.length - 1 && "pb-6")} />
      )}
      {videos.map(video=>urls[video.path]?<video key={video.path} src={urls[video.path]} controls playsInline preload="metadata" aria-label={video.name} className="max-h-80 max-w-full rounded-xl"/>:<div key={video.path} className="aspect-video w-56 max-w-full animate-pulse rounded-xl bg-muted"/>)}
      {files.map((f) => {
        const extension = f.name.match(/\.([a-z0-9]{1,5})$/i)?.[1]
        return <CachedDownload
          key={f.path}
          url={urls[f.path] ? `${urls[f.path]}&download=${encodeURIComponent(f.name)}` : undefined}
          name={f.name}
          className={cn(
            "chat-attachment chat-file-row flex min-w-0 items-center gap-2 rounded-xl",
            !singleFile && "bg-foreground/5 p-1.5",
            !urls[f.path] && "pointer-events-none opacity-60",
          )}
        >
          <span aria-hidden="true" className="grid h-9 w-8 shrink-0 place-items-center rounded-md bg-foreground/10">
            {extension ? <span className="text-[9px] font-semibold uppercase">{extension}</span> : <FileText className="size-4" />}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium leading-tight">{f.name}</span>
            <span className="chat-file-info flex flex-wrap items-center justify-between gap-x-2 text-[11px] leading-tight text-muted-foreground">
              <span>{formatBytes(f.size)}</span>
              {singleFile && footer}
            </span>
          </span>
          <Download className="size-4 shrink-0" />
        </CachedDownload>
      })}
      {text && <div data-message-text className={inlineTime ? "chat-text-inline" : undefined}><RichText text={text} />{inlineTime && footer}</div>}
      {profileUrl && <ProfileLinkPreview url={profileUrl} />}
      {postUrl && <PostLinkPreview key={postUrl} id={postIdFromUrl(postUrl)!} />}
      {!inlineTime && !singleFile && (inlineAudioFooter ? <span className="absolute right-2 bottom-1">{footer}</span> : footer)}
    </div>
  )
}

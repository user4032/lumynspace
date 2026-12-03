"use client"

import { useEffect, useRef, useState } from "react"
import { Download, FileText, Pause, Play, Volume2, VolumeX } from "lucide-react"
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
import { ChatPhoto } from "./chat-photo"

export function splitLegacy(content: string): { text: string; images: string[] } {
  const {text,images}=splitMessageText(content)
  return { text, images: images.map((url) => protectedPostMediaUrl(url, SUPABASE_URL, isPrivatePostMediaEnabled)) }
}

export function messageSummary(content: string, attachments: ChatAttachment[] = [], storyLabel = "Story"): string {
  return messageTextSummary(content,attachments,storyLabel)
}

export function formatVoice(sec?: number) {
  if (!sec || sec < 0) return "0:00"
  return `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, "0")}`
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
  const { ref: waveformRef, bars } = useAudioEnvelope(path, src)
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
    <div ref={waveformRef} role="region" aria-label={t("chat.audioLabel")} className="chat-attachment flex w-[min(100%,25rem)] min-w-0 max-w-full items-center gap-2 rounded-2xl bg-muted/65 p-3 text-foreground sm:gap-2.5">
      <button
        type="button"
        onClick={() => void togglePlayback()}
        aria-label={t(playing ? "chat.audioPause" : "chat.audioPlay")}
        disabled={!src}
        className="grid size-10 shrink-0 place-items-center rounded-full bg-foreground text-background transition-opacity hover:opacity-80 disabled:opacity-40"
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
  footer,
}: {
  content: string
  attachments?: ChatAttachment[]
  urls: Record<string, string>
  mine: boolean
  onOpenStory?: (story: ChatStorySnapshot) => void
  footer: React.ReactNode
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
  const videos = attachments.filter((a) => a.kind === "file" && a.mime.startsWith("video/"))
  const files = attachments.filter((a) => a.kind === "file" && !a.mime.startsWith("video/"))
  const voices = attachments.filter((a) => a.kind === "audio")
  const profileUrl = firstProfileUrl(textForEmbeds(text))
  const postUrl = firstPostUrl(textForEmbeds(text))
  const inlineTime = Boolean(text && !attachments.length && !images.length && !profileUrl && !postUrl)
  const singleFile = !text && !images.length && attachments.length === 1 && files.length === 1

  return (
    <div data-message-body className="flex min-w-0 flex-col gap-1.5">
      {stories.map((s) => (
        <StoryReplyCard key={s.id} story={s} mine={mine} onOpen={onOpenStory ?? (() => undefined)} />
      ))}
      {pics.length > 0 && (
        <div className={cn("grid gap-1", pics.length > 1 && "grid-cols-2")}>
          {pics.map((p) =>
            p.src ? (
            <ChatPhoto key={p.key} src={p.src} name={p.name} className="block w-fit max-w-full cursor-zoom-in overflow-hidden rounded-xl">
                {/* eslint-disable-next-line @next/next/no-img-element -- підписані URL, змінні розміри */}
                <img
                  src={p.src}
                  alt={p.name}
                  width={p.width}
                  height={p.height}
                  loading="lazy"
                  className="chat-message-image h-auto max-h-[420px] w-auto max-w-full object-contain transition-opacity hover:opacity-90"
                />
              </ChatPhoto>
            ) : (
              <div key={p.key} className="aspect-[4/3] w-48 animate-pulse rounded-xl bg-muted" />
            ),
          )}
        </div>
      )}
      {voices.map((v) => <VoiceMessage key={v.path} path={v.path} src={urls[v.path]} duration={v.duration} />)}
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
      {!inlineTime && !singleFile && footer}
    </div>
  )
}

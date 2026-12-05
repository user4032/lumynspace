"use client"

import { useEffect, useRef, useState } from "react"
import { readAudioMetadata } from "@/lib/audio-metadata"
import { audioTitle } from "@/lib/audio-media"
import { disposeAudioUrl } from "@/lib/audio-object-urls"
import { AudioArtwork, AudioCard } from "./audio-card"

type Metadata = Awaited<ReturnType<typeof readAudioMetadata>>
const metadataCache = new Map<string | Blob, Promise<Metadata>>()

function loadMetadata(source: string | Blob, name: string): Promise<Metadata> {
  const saved = metadataCache.get(source)
  if (saved) return saved
  const pending = (async () => {
    let blob: Blob
    if (typeof source === "string") {
      const response = await fetch(source)
      if (!response.ok || Number(response.headers.get("content-length")) > 25 * 1024 * 1024) throw new Error("Audio unavailable")
      blob = await response.blob()
    } else blob = source
    if (blob.size > 25 * 1024 * 1024) throw new Error("Audio too large")
    return readAudioMetadata(new File([blob], name, { type: blob.type }))
  })()
  metadataCache.set(source, pending)
  if (metadataCache.size > 24) metadataCache.delete(metadataCache.keys().next().value!)
  // Retry transient signed URL/network failures on a later mount.
  void pending.catch(() => { if (metadataCache.get(source) === pending) metadataCache.delete(source) })
  return pending
}

function useFileMetadata(source: string | Blob | undefined, name: string) {
  const [state, setState] = useState<{ source: string | Blob; metadata: Metadata; cover?: string }>()
  useEffect(() => {
    if (!source) return
    let cancelled = false
    let cover: string | undefined
    void loadMetadata(source, name).then(metadata => {
      if (cancelled) return
      cover = metadata.cover ? URL.createObjectURL(metadata.cover) : undefined
      setState({ source, metadata, cover })
    }).catch(() => {})
    return () => { cancelled = true; if (cover) disposeAudioUrl(cover) }
  }, [source, name])
  useEffect(() => {
    const clear = () => { metadataCache.clear(); setState(undefined) }
    window.addEventListener("lumyn:chat-url-cache-changed", clear)
    return () => window.removeEventListener("lumyn:chat-url-cache-changed", clear)
  }, [])
  return state?.source === source ? state : undefined
}

export function AudioFilePreview({ blob, name }: { blob: Blob; name: string }) {
  const details = useFileMetadata(blob, name)
  return <AudioArtwork cover={details?.cover} className="size-full rounded-lg" />
}

export function AudioFileCard({ src, name, ...props }: Omit<React.ComponentProps<typeof AudioCard>, "title" | "cover" | "artist"> & { name: string }) {
  const card = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    if (!card.current || typeof IntersectionObserver === "undefined") return
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) { setVisible(true); observer.disconnect() }
    }, { rootMargin: "160px" })
    observer.observe(card.current)
    return () => observer.disconnect()
  }, [])
  const details = useFileMetadata(visible || typeof IntersectionObserver === "undefined" ? src : undefined, name)
  return <div ref={card} className="min-w-0"><AudioCard {...props} src={src} title={details?.metadata.title || audioTitle(name) || "Аудіо"} artist={details?.metadata.artist} cover={details?.cover} /></div>
}

"use client"

import { useEffect, useRef, useState } from "react"
import { audioEnvelope } from "./audio-envelope"
import { CHAT_URL_CACHE_CHANGED } from "./chat-url-cache"

type AudioDetails = { bars: number[]; duration: number }
const empty: AudioDetails = { bars: [], duration: 0 }
const cache = new Map<string, Promise<AudioDetails>>()
const controllers = new Set<AbortController>()
let pending = Promise.resolve()
if (typeof window !== "undefined") window.addEventListener(CHAT_URL_CACHE_CHANGED, () => { cache.clear(); for (const controller of controllers) controller.abort(); controllers.clear() })

function loadEnvelope(path: string, src: string) {
  const existing = cache.get(path)
  if (existing) return existing
  const controller = new AbortController()
  controllers.add(controller)
  const task = pending.then(async () => {
    let context: AudioContext | undefined
    try {
      if (controller.signal.aborted) return empty
      const response = await fetch(src, { signal: controller.signal })
      if (!response.ok || Number(response.headers.get("content-length")) > 20 * 1024 * 1024 || !response.body) return empty
      const reader = response.body.getReader(), chunks: Uint8Array[] = []
      let size = 0
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        size += value.byteLength
        if (size > 20 * 1024 * 1024) { await reader.cancel(); return empty }
        chunks.push(value)
      }
      const data = new Uint8Array(size)
      let offset = 0
      for (const chunk of chunks) { data.set(chunk, offset); offset += chunk.length }
      if (controller.signal.aborted) return empty
      context = new AudioContext()
      const audio = await context.decodeAudioData(data.buffer)
      if (controller.signal.aborted) return empty
      return {
        duration: audio.duration,
        bars: audio.duration > 600 ? [] : audioEnvelope(Array.from({ length: audio.numberOfChannels }, (_, channel) => audio.getChannelData(channel))),
      }
    } catch { return empty }
    finally { controllers.delete(controller); if (context) await context.close().catch(() => {}) }
  })
  pending = task.then(() => {})
  cache.set(path, task)
  void task.then(result => { if (!result.duration && cache.get(path) === task) cache.delete(path) })
  if (cache.size > 96) cache.delete(cache.keys().next().value!)
  return task
}

export function useAudioEnvelope(path: string, src?: string) {
  const ref = useRef<HTMLDivElement>(null)
  const [details, setDetails] = useState(empty)
  useEffect(() => {
    if (!src) return
    let active = true, started = false
    const load = () => { if (started) return; started = true; void loadEnvelope(path, src).then(values => { if (active) setDetails(values) }) }
    const observer = new IntersectionObserver(entries => { if (entries.some(entry => entry.isIntersecting)) { load(); observer.disconnect() } }, { rootMargin: "100px" })
    if (ref.current) observer.observe(ref.current)
    return () => { active = false; observer.disconnect() }
  }, [path, src])
  return { ref, ...details }
}

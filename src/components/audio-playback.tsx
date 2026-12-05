"use client"

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react"
import { holdAudioUrl, releaseAudioUrl } from "@/lib/audio-object-urls"
import { CHAT_URL_CACHE_CHANGED } from "@/lib/chat-url-cache"

type Track = {
  id: string
  src: string
  title: string
  artist?: string
  cover?: string
  origin: string
  routes?: readonly string[]
}

type PlaybackState = {
  track: Track | null
  playing: boolean
  time: number
  duration: number
  volume: number
  failed: boolean
}

const initial: PlaybackState = { track: null, playing: false, time: 0, duration: 0, volume: 1, failed: false }
const AudioPlayback = createContext<{
  state: PlaybackState
  start: (track: Track) => void
  toggle: () => void
  stop: () => void
  seek: (value: number) => void
  setVolume: (value: number) => void
  updateMetadata: (id: string, metadata: Pick<Track, "title" | "artist" | "cover">) => void
} | null>(null)

export function AudioPlaybackProvider({ children }: { children: ReactNode }) {
  const audioRef = useRef<HTMLAudioElement>(null)
  const selected = useRef<Track | null>(null)
  const [state, setState] = useState(initial)
  const updateMetadata = useCallback((id: string, metadata: Pick<Track, "title" | "artist" | "cover">) => {
    const track = selected.current
    if (!track || track.id !== id || (track.title === metadata.title && track.artist === metadata.artist && track.cover === metadata.cover)) return
    if (track.cover !== metadata.cover) {
      holdAudioUrl(metadata.cover)
      releaseAudioUrl(track.cover)
    }
    selected.current = { ...track, ...metadata }
    setState(current => ({ ...current, track: selected.current }))
  }, [])

  useEffect(() => {
    const phone = window.matchMedia("(width < 48rem), (pointer: coarse)")
    const resetPhoneVolume = () => { if (phone.matches && audioRef.current) audioRef.current.volume = 1 }
    resetPhoneVolume()
    phone.addEventListener("change", resetPhoneVolume)
    return () => phone.removeEventListener("change", resetPhoneVolume)
  }, [])

  const stop = useCallback(() => {
    const last = selected.current
    selected.current = null
    const audio = audioRef.current
    if (audio?.hasAttribute("src")) {
      audio.pause()
      audio.removeAttribute("src")
      audio.load()
    }
    releaseAudioUrl(last?.src)
    releaseAudioUrl(last?.cover)
    setState(current => ({ ...initial, volume: current.volume }))
  }, [])

  useEffect(() => {
    window.addEventListener(CHAT_URL_CACHE_CHANGED, stop)
    return () => {
      window.removeEventListener(CHAT_URL_CACHE_CHANGED, stop)
      releaseAudioUrl(selected.current?.src)
      releaseAudioUrl(selected.current?.cover)
    }
  }, [stop])

  function play(track: Track, audio: HTMLAudioElement) {
    setState(current => ({ ...current, failed: false }))
    // Voice notes keep their own waveform player, but share the same output.
    audio.ownerDocument.querySelectorAll("audio").forEach(other => { if (other !== audio) other.pause() })
    void audio.play().catch(error => {
      if (selected.current === track && error?.name !== "AbortError") {
        setState(current => ({ ...current, playing: false, failed: true }))
      }
    })
  }

  function start(track: Track) {
    const audio = audioRef.current
    if (!audio) return
    const last = selected.current
    if (last?.id === track.id && !audio.error && (!audio.paused || last.src === track.src)) {
      if (audio.paused) play(last, audio)
      else audio.pause()
      return
    }
    audio.pause()
    holdAudioUrl(track.src)
    holdAudioUrl(track.cover)
    if (last?.src !== track.src) releaseAudioUrl(last?.src)
    if (last?.cover !== track.cover) releaseAudioUrl(last?.cover)
    selected.current = track
    audio.src = track.src
    setState(current => ({ ...initial, track, volume: current.volume }))
    play(track, audio)
  }

  function toggle() {
    const audio = audioRef.current
    const track = selected.current
    if (!audio || !track) return
    if (!audio.paused) audio.pause()
    else {
      if (audio.error) audio.load()
      play(track, audio)
    }
  }

  function updateTimes(audio: HTMLAudioElement) {
    if (!selected.current) return
    const time = Number.isFinite(audio.currentTime) ? audio.currentTime : 0
    const duration = Number.isFinite(audio.duration) ? audio.duration : 0
    setState(current => current.time === time && current.duration === duration ? current : { ...current, time, duration })
  }

  return (
    <AudioPlayback.Provider value={{
      state, start, toggle, stop, updateMetadata,
      seek(value) {
        const audio = audioRef.current
        if (audio && Number.isFinite(value) && Number.isFinite(audio.duration)) audio.currentTime = Math.min(audio.duration, Math.max(0, value))
      },
      setVolume(value) {
        const audio = audioRef.current
        if (audio && Number.isFinite(value)) audio.volume = Math.min(1, Math.max(0, value))
      },
    }}>
      <audio
        ref={audioRef}
        data-audio-engine
        hidden
        preload="metadata"
        onPlay={event => {
          if (selected.current && !event.currentTarget.paused) setState(current => ({ ...current, playing: true, failed: false }))
        }}
        onPause={event => {
          if (selected.current && event.currentTarget.paused) setState(current => ({ ...current, playing: false }))
        }}
        onEnded={event => { if (event.currentTarget.ended) stop() }}
        onError={event => { if (selected.current && event.currentTarget.error) setState(current => ({ ...current, playing: false, failed: true })) }}
        onTimeUpdate={event => updateTimes(event.currentTarget)}
        onDurationChange={event => updateTimes(event.currentTarget)}
        onLoadedMetadata={event => updateTimes(event.currentTarget)}
        onVolumeChange={event => {
          const volume = event.currentTarget.volume
          setState(current => ({ ...current, volume }))
        }}
      />
      {children}
    </AudioPlayback.Provider>
  )
}

export function useAudioPlayback() {
  const playback = useContext(AudioPlayback)
  if (!playback) throw new Error("AudioPlaybackProvider is missing")
  return playback
}

"use client"

import { useEffect, useState } from "react"
import { disposeAudioUrl } from "./audio-object-urls"
import { readAudioMetadata } from "./audio-metadata"

type DemoTrack = { title: string; artist?: string; audio: File; cover?: File }
const trackChanged = "lumyn:demo-profile-track"

function database() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("lumyn-demo-profile-media", 1)
    request.onupgradeneeded = () => request.result.createObjectStore("tracks")
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

export async function saveDemoProfileTrack(owner: string, track: DemoTrack | null) {
  const db = await database()
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("tracks", "readwrite")
      const store = tx.objectStore("tracks")
      if (track) store.put(track, owner)
      else store.delete(owner)
      tx.oncomplete = () => resolve()
      tx.onabort = () => reject(tx.error)
    })
  } finally { db.close() }
  window.dispatchEvent(new Event(trackChanged))
}

async function readDemoProfileTrack(owner: string) {
  const db = await database()
  try {
    return await new Promise<DemoTrack | undefined>((resolve, reject) => {
      const request = db.transaction("tracks").objectStore("tracks").get(owner)
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
  } finally { db.close() }
}

export function useDemoProfileTrack(owner?: string) {
  const [track, setTrack] = useState<{ owner: string; id: string; title: string; artist?: string; src: string; cover?: string } | null>(null)
  useEffect(() => {
    if (!owner) return
    let active = true
    let generation = 0
    let urls: string[] = []
    const clear = () => { urls.forEach(disposeAudioUrl); urls = [] }
    const load = () => {
      const request = ++generation
      void readDemoProfileTrack(owner).then(async value => {
        const artist = value && (value.artist ?? (await readAudioMetadata(value.audio)).artist)
        if (!active || request !== generation) return
        clear()
        if (!value) { setTrack(null); return }
        const src = URL.createObjectURL(value.audio)
        const cover = value.cover ? URL.createObjectURL(value.cover) : undefined
        urls = cover ? [src, cover] : [src]
        const id = `profile:${owner}:${value.audio.name}:${value.audio.size}:${value.audio.lastModified}`
        setTrack({ owner, id, title: value.title, artist, src, cover })
      }).catch(() => {})
    }
    load()
    window.addEventListener(trackChanged, load)
    return () => { active = false; clear(); window.removeEventListener(trackChanged, load) }
  }, [owner])
  return track?.owner === owner ? track : null
}

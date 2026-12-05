"use client"

import { useRef, useState } from "react"
import { Music2 } from "lucide-react"
import { toast } from "sonner"
import { AudioCard } from "@/components/audio-card"
import { Button } from "@/components/ui/button"
import { AUDIO_ACCEPT, audioExtension, audioMime, audioTitle, audioUploadBody } from "@/lib/audio-media"
import { readAudioMetadata } from "@/lib/audio-metadata"
import { saveDemoProfileTrack, useDemoProfileTrack } from "@/lib/demo-profile-track"
import { isMockMode } from "@/lib/env"
import { PROFILE_AUDIO_BUCKET, PROFILE_AUDIO_LIMIT, profileTrackUrl } from "@/lib/profile-track"
import { getSupabaseBrowserClient } from "@/lib/supabase/client"
import { updateProfile } from "@/lib/actions/viewer"
import { useMe, viewerActions } from "@/lib/viewer-store"

export function ProfileTrackEditor() {
  const me = useMe()
  const ownTrack = me.widgets?.profile_track
  const demo = useDemoProfileTrack(isMockMode ? me.id : undefined)
  const [audio, setAudio] = useState<File>()
  const [pending, setPending] = useState(false)
  const audioInput = useRef<HTMLInputElement>(null)
  const playable = demo ?? (ownTrack && { title: ownTrack.title, artist: ownTrack.artist, src: profileTrackUrl(ownTrack.path), cover: ownTrack.cover ? profileTrackUrl(ownTrack.cover) : undefined })

  async function save(remove = false) {
    const mime = audio && audioMime(audio.type, audio.name)
    if (!remove && (!audio || !mime || !audio.size || audio.size > PROFILE_AUDIO_LIMIT)) {
      toast.error("Оберіть аудіофайл до 10 МБ")
      return
    }

    setPending(true)
    try {
      const metadata = !remove && audio ? await readAudioMetadata(audio) : undefined
      const cover = metadata?.cover
      const title = metadata?.title || (audio ? audioTitle(audio.name) : "") || "Аудіо"
      if (isMockMode) {
        await saveDemoProfileTrack(me.id, !remove && audio ? { audio, title, artist: metadata?.artist, cover } : null)
      } else {
        const client = getSupabaseBrowserClient()
        if (!client || !me.id) throw new Error("Увійдіть, щоб зберегти аудіо")
        const bucket = client.storage.from(PROFILE_AUDIO_BUCKET)
        const files: string[] = []
        let track = null
        if (!remove && audio && mime) {
          const base = `${me.id}/${crypto.randomUUID()}`
          const path = `${base}.${audioExtension(mime)}`
          const result = await bucket.upload(path, audioUploadBody(audio, mime), { contentType: mime })
          if (result.error) throw new Error(result.error.message)
          files.push(path)
          let coverPath: string | undefined
          if (cover) {
            coverPath = `${base}-cover.${cover.type === "image/jpeg" ? "jpg" : cover.type.split("/")[1]}`
            const image = await bucket.upload(coverPath, cover, { contentType: cover.type })
            if (image.error) {
              await bucket.remove(files)
              throw new Error(image.error.message)
            }
            files.push(coverPath)
          }
          track = { title, path, ...(metadata?.artist ? { artist: metadata.artist } : {}), ...(coverPath ? { cover: coverPath } : {}) }
        }
        const saved = await updateProfile({ profileTrack: track }, me.id)
        if (!saved.ok) {
          if (files.length) await bucket.remove(files)
          throw new Error(saved.error)
        }
        viewerActions.updateProfile({ profileTrack: track })
        if (ownTrack) await bucket.remove(ownTrack.cover ? [ownTrack.path, ownTrack.cover] : [ownTrack.path])
      }
      if (audioInput.current) audioInput.current.value = ""
      setAudio(undefined)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Не вдалося зберегти аудіо")
    } finally { setPending(false) }
  }

  return (
    <section className="mt-4 grid gap-3" aria-label="Аудіо в профілі">
      <h3 className="text-sm font-medium">Аудіо в профілі</h3>
      {playable && <AudioCard key={playable.src} trackId={demo?.id ?? `profile:${me.id}:${ownTrack?.path ?? playable.title}`} {...playable} />}
      <div className="grid min-w-0 gap-2">
        <p className="text-xs text-muted-foreground">Аудіофайл до 10 МБ</p>
        <input ref={audioInput} type="file" accept={AUDIO_ACCEPT} aria-label="Вибрати аудіофайл для профілю" onChange={event => setAudio(event.target.files?.[0])} disabled={pending} hidden />
        <div className="flex min-w-0 flex-wrap items-center gap-3">
          <Button type="button" variant="outline" disabled={pending} onClick={() => audioInput.current?.click()} className="h-10 border-foreground/30 bg-background px-4 hover:border-foreground/60">
            <Music2 aria-hidden />{audio ? "Змінити файл" : "Вибрати файл"}
          </Button>
          <span role="status" className="min-w-0 max-w-full truncate text-sm text-muted-foreground" title={audio?.name}>{audio?.name ?? "Файл не вибрано"}</span>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">Назва й обкладинка підтягуються з аудіофайлу. Якщо обкладинки немає, показуємо значок музики.</p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" onClick={() => void save()} disabled={pending || !audio}>Зберегти аудіо</Button>
        {playable && <Button type="button" size="sm" variant="ghost" onClick={() => void save(true)} disabled={pending}>Прибрати</Button>}
      </div>
    </section>
  )
}

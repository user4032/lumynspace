"use client"

import { useEffect, useRef, useState } from "react"
import { Star } from "lucide-react"
import { toast } from "sonner"
import { useMe } from "@/lib/viewer-store"
import { GIF_FAVORITES_CHANGED, gifFavoritesKey, readGifFavorites, writeGifFavorites, type ChatGif } from "@/lib/chat-gifs"
import { removeSavedGif, saveGifMedia } from "@/lib/saved-gif-files"
import { cn } from "@/lib/utils"

export function GifFavoriteButton({ src, identity, title, width, height, className }: { src: string; identity: string; title?: string; width?: number; height?: number; className?: string }) {
  const owner = useMe().id
  const [favorites, setFavorites] = useState<{ owner: string; values: ChatGif[] }>()
  const [pending, setPending] = useState(false)
  const request = useRef<AbortController | null>(null)
  useEffect(() => {
    const sync = () => { try { setFavorites({ owner, values: readGifFavorites(window.localStorage.getItem(gifFavoritesKey(owner))) }) } catch {} }
    sync()
    window.addEventListener(GIF_FAVORITES_CHANGED, sync)
    window.addEventListener("storage", sync)
    return () => { request.current?.abort(); window.removeEventListener(GIF_FAVORITES_CHANGED, sync); window.removeEventListener("storage", sync) }
  }, [owner])
  const saved = favorites?.owner === owner ? favorites.values.find(gif => gif.origins?.includes(identity)) : undefined
  async function toggle() {
    if (pending) return
    setPending(true)
    try {
      if (saved) {
        const current = readGifFavorites(window.localStorage.getItem(gifFavoritesKey(owner)))
        writeGifFavorites(owner, current.filter(gif => gif.id !== saved.id))
        await removeSavedGif(owner, saved.id).catch(() => {})
        toast.success("GIF прибрано з Обраних")
      } else {
        request.current = new AbortController()
        await saveGifMedia(owner, src, identity, title, width, height, request.current.signal)
        toast.success("GIF збережено в Обрані")
      }
    } catch (error) { if (!request.current?.signal.aborted) toast.error(error instanceof Error ? error.message : "Не вдалося зберегти GIF") }
    finally { setPending(false) }
  }
  if (!owner) return null
  return <button type="button" aria-label={saved ? "Прибрати GIF з Обраних" : "Зберегти GIF в Обрані"} aria-pressed={!!saved} aria-busy={pending} disabled={pending} title={saved ? "Прибрати GIF з Обраних" : "Зберегти GIF в Обрані"} onClick={event => { event.stopPropagation(); void toggle() }} className={cn("absolute top-2 right-2 z-10 grid size-8 place-items-center rounded-full bg-black/60 text-white backdrop-blur transition-opacity hover:bg-black/80 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-white disabled:opacity-50", className)}>
    <Star className={cn("size-4", saved && "fill-current text-yellow-300")} aria-hidden />
  </button>
}

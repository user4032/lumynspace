"use client"

import { useEffect, useRef, useState } from "react"
import { Star } from "lucide-react"
import { useMe } from "@/lib/viewer-store"
import { downloadChatGif, GIF_FAVORITES_CHANGED, gifFavoritesKey, isLocalGif, parseChatGif, readGifFavorites, writeGifFavorites, type ChatGif } from "@/lib/chat-gifs"
import { readSavedGif, removeSavedGif } from "@/lib/saved-gif-files"
import { cn } from "@/lib/utils"

const apiKey = process.env.NEXT_PUBLIC_GIPHY_API_KEY?.trim()

export function ChatGifPanel({ onPick, onUpload }: { onPick: (file: File) => void; onUpload: () => void }) {
  const owner = useMe().id
  const [query, setQuery] = useState("")
  const [favoritesOnly, setFavoritesOnly] = useState(false)
  const [favorites, setFavorites] = useState<ChatGif[]>([])
  const [items, setItems] = useState<ChatGif[]>([])
  const [offset, setOffset] = useState(0)
  const [more, setMore] = useState(false)
  const [loading, setLoading] = useState(false)
  const [picking, setPicking] = useState<string>()
  const [error, setError] = useState("")
  const [localPreviews, setLocalPreviews] = useState<{ owner: string; urls: Record<string, string> }>()
  const download = useRef<AbortController | null>(null)
  useEffect(() => () => download.current?.abort(), [])
  useEffect(() => {
    const sync = () => { try { setFavorites(readGifFavorites(localStorage.getItem(gifFavoritesKey(owner)))) } catch { setFavorites([]) } }
    sync()
    window.addEventListener("storage", sync)
    window.addEventListener(GIF_FAVORITES_CHANGED, sync)
    return () => { window.removeEventListener("storage", sync); window.removeEventListener(GIF_FAVORITES_CHANGED, sync) }
  }, [owner])
  const localIds = favorites.filter(isLocalGif).map(gif => gif.id).sort().join(",")
  useEffect(() => {
    if (!favoritesOnly || !localIds) return
    let cancelled = false
    const urls: Record<string, string> = {}
    void Promise.all(localIds.split(",").map(async id => {
      try { const file = await readSavedGif(owner, id); if (!cancelled) urls[id] = URL.createObjectURL(file) } catch {}
    })).then(() => { if (!cancelled) setLocalPreviews({ owner, urls }) })
    return () => { cancelled = true; Object.values(urls).forEach(url => URL.revokeObjectURL(url)) }
  }, [owner, localIds, favoritesOnly])
  useEffect(() => {
    if (!apiKey || favoritesOnly) return
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      setLoading(true)
      setError("")
      try {
        const params = new URLSearchParams({ api_key: apiKey, limit: "24", offset: String(offset), rating: "pg-13", ...(query.trim() ? { q: query.trim() } : {}) })
        const response = await fetch(`https://api.giphy.com/v1/gifs/${query.trim() ? "search" : "trending"}?${params}`, { signal: controller.signal, credentials: "omit" })
        if (!response.ok) throw new Error(response.status === 429 ? "Забагато запитів. Спробуйте трохи пізніше" : "Не вдалося завантажити GIF")
        const result = await response.json()
        const next: ChatGif[] = (Array.isArray(result.data) ? result.data : []).flatMap((item: { id: string; title: string; images?: Record<string, { url: string; width: string; height: string }> }) => {
          const image = item.images?.original
          const preview = item.images?.fixed_width
          const gif = parseChatGif({ id: item.id, title: item.title, url: image?.url, preview: preview?.url, width: image?.width, height: image?.height })
          return gif ? [gif] : []
        })
        if (controller.signal.aborted) return
        setItems(rows => offset ? [...rows, ...next.filter(item => !rows.some(row => row.id === item.id))] : next)
        setMore((result.pagination?.offset ?? 0) + (result.pagination?.count ?? 0) < (result.pagination?.total_count ?? 0))
      } catch (err) { if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "Не вдалося завантажити GIF") }
      finally { if (!controller.signal.aborted) setLoading(false) }
    }, query.trim() ? 300 : 0)
    return () => { clearTimeout(timer); controller.abort() }
  }, [query, offset, favoritesOnly])
  function favorite(gif: ChatGif) {
    if (!favorites.some(row => row.id === gif.id) && favorites.length >= 100) { setError("В Обраних уже 100 GIF. Приберіть одну, щоб додати нову"); return }
    const next = favorites.some(row => row.id === gif.id) ? favorites.filter(row => row.id !== gif.id) : [gif, ...favorites].slice(0, 100)
    try {
      writeGifFavorites(owner, next)
      setFavorites(next)
      if (isLocalGif(gif) && !next.some(row => row.id === gif.id)) void removeSavedGif(owner, gif.id).catch(() => {})
    }
    catch { setError("Не вдалося зберегти GIF в Обрані") }
  }
  async function pick(gif: ChatGif) {
    if (picking) return
    download.current = new AbortController()
    setPicking(gif.id)
    setError("")
    try {
      const file = isLocalGif(gif) ? await readSavedGif(owner, gif.id) : await downloadChatGif(gif, download.current.signal)
      if (!download.current.signal.aborted) onPick(file)
    }
    catch (err) { if (!download.current.signal.aborted) setError(err instanceof Error ? err.message : "Не вдалося додати GIF") }
    finally { setPicking(undefined) }
  }
  const visible = favoritesOnly ? favorites.filter(gif => gif.title.toLocaleLowerCase().includes(query.toLocaleLowerCase())) : items
  return <div className="w-[min(328px,calc(100vw-32px))] space-y-2">
    <div className="flex items-center gap-1 text-xs">
      <button type="button" aria-pressed={!favoritesOnly} onClick={() => setFavoritesOnly(false)} className={cn("rounded-md px-3 py-2", !favoritesOnly && "bg-muted font-semibold")}>GIPHY</button>
      <button type="button" aria-pressed={favoritesOnly} onClick={() => { setFavoritesOnly(true); setLoading(false); setError("") }} className={cn("rounded-md px-3 py-2", favoritesOnly && "bg-muted font-semibold")}>Обрані · {favorites.length}</button>
      <button type="button" onClick={onUpload} className="ml-auto rounded-md px-2 py-2 hover:bg-muted">З файлу</button>
    </div>
    <input aria-label="Пошук GIF" placeholder="Знайти GIF…" value={query} onChange={event => { setQuery(event.target.value); setOffset(0); setItems([]) }} maxLength={100} className="w-full rounded-lg border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring" />
    <div aria-busy={loading || !!picking} className="max-h-[min(300px,40dvh)] min-h-32 overflow-y-auto overscroll-contain">
      {!apiKey && !favoritesOnly && <p className="px-3 py-8 text-center text-sm text-muted-foreground">Каталог GIF ще не підключено. Можна додати GIF із файлу.</p>}
      {!!visible.length && <div className="grid grid-cols-2 gap-1.5">{visible.map(gif => <div key={gif.id} className="relative overflow-hidden rounded-lg bg-muted">
        <button type="button" aria-label={`Додати ${gif.title || "GIF"}`} onClick={() => void pick(gif)} disabled={!!picking} className="block w-full disabled:opacity-50">
          {/* eslint-disable-next-line @next/next/no-img-element -- GIPHY animated previews */}
          {isLocalGif(gif) ? localPreviews?.owner === owner && localPreviews.urls[gif.id] ? <img src={localPreviews.urls[gif.id]} alt={gif.title} loading="lazy" width={gif.width} height={gif.height} className="h-28 w-full object-cover" /> : <span className="grid h-28 place-items-center text-sm text-muted-foreground">GIF</span> : <img src={gif.preview} alt={gif.title} loading="lazy" width={gif.width} height={gif.height} className="h-28 w-full object-cover" />}
        </button>
        <button type="button" aria-label={favorites.some(row => row.id === gif.id) ? "Прибрати з Обраних" : "Зберегти GIF в Обрані"} aria-pressed={favorites.some(row => row.id === gif.id)} onClick={() => favorite(gif)} className="absolute top-1 right-1 grid size-8 place-items-center rounded-full bg-black/60 text-white focus-visible:ring-2 focus-visible:ring-white"><Star className={cn("size-4", favorites.some(row => row.id === gif.id) && "fill-current text-yellow-300")} /></button>
      </div>)}</div>}
      {loading && <p role="status" className="py-3 text-center text-xs text-muted-foreground">Завантаження GIF…</p>}
      {picking && <p role="status" className="py-3 text-center text-xs text-muted-foreground">Додаємо GIF…</p>}
      {!loading && !visible.length && (favoritesOnly || apiKey) && <p className="px-3 py-8 text-center text-sm text-muted-foreground">{favoritesOnly ? "Зберігайте GIF зірочкою — вони з’являться тут" : "Нічого не знайдено"}</p>}
      {!favoritesOnly && more && <button type="button" disabled={loading} onClick={() => setOffset(value => value + 24)} className="mt-2 w-full rounded-lg px-3 py-2 text-sm hover:bg-muted disabled:opacity-50">Показати ще</button>}
    </div>
    {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
    <a href="https://giphy.com" target="_blank" rel="noreferrer" className="block text-right text-[10px] font-semibold text-muted-foreground">Powered By GIPHY</a>
  </div>
}

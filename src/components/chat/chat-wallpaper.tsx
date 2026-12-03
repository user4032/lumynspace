"use client"

import { useRef, useState, useSyncExternalStore } from "react"
import { Images, Shuffle } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"

const presets = [
  { id: "roblox", name: "Roblox", src: "/chat-wallpapers/roblox.webp" },
  { id: "minecraft", name: "Minecraft", src: "/chat-wallpapers/minecraft.webp" },
]
const legacyPresets = [
  { id: "city", name: "Місто", src: "/mock/post-1.jpg" },
  { id: "field", name: "Поле", src: "/mock/post-3.jpg" },
]
const changed = "lumyn:chat-wallpaper-changed"
function subscribe(refresh: () => void) {
  window.addEventListener(changed, refresh)
  window.addEventListener("storage", refresh)
  return () => {
    window.removeEventListener(changed, refresh)
    window.removeEventListener("storage", refresh)
  }
}

export function useChatWallpaper(owner: string, conversation: string) {
  const key = owner && conversation ? `lumyn:wallpaper:${owner}:${conversation}` : ""
  const value = useSyncExternalStore(subscribe, () => {
    try { return key ? localStorage.getItem(key) : null } catch { return null }
  }, () => null)
  const preset = presets.find(preset => preset.id === value) ?? legacyPresets.find(preset => preset.id === value)
  const src = preset?.src ??
    (value?.startsWith("data:image/jpeg;base64,") ? value : null)
  return {
    key, value,
    style: src ? { backgroundImage: `url("${src}")`, backgroundSize: "cover", backgroundPosition: "center" } : undefined,
  }
}

export function ChatWallpaperPicker({ wallpaper, compact = false }: {
  wallpaper: ReturnType<typeof useChatWallpaper>
  compact?: boolean
}) {
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  function save(value: string | null) {
    if (!wallpaper.key) return
    try {
      if (value) localStorage.setItem(wallpaper.key, value)
      else localStorage.removeItem(wallpaper.key)
      window.dispatchEvent(new Event(changed))
    } catch { toast.error("Не вдалося зберегти фон. Перевірте вільне місце в браузері.") }
  }
  function pickRandom() {
    const options = presets.filter(preset => preset.id !== wallpaper.value)
    const next = options[Math.floor(Math.random() * options.length)]
    if (next) save(next.id)
  }
  async function upload(file?: File) {
    if (!file) return
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 12 * 1024 * 1024) {
      toast.error("Виберіть JPG, PNG або WebP до 12 МБ")
      return
    }
    setBusy(true)
    const url = URL.createObjectURL(file)
    try {
      const image = new Image()
      image.src = url
      await image.decode()
      const scale = Math.min(1, 1440 / Math.max(image.naturalWidth, image.naturalHeight))
      const canvas = document.createElement("canvas")
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
      const context = canvas.getContext("2d")
      if (!context) throw new Error()
      context.drawImage(image, 0, 0, canvas.width, canvas.height)
      save(canvas.toDataURL("image/jpeg", .75))
    } catch { toast.error("Не вдалося відкрити фото") }
    finally { URL.revokeObjectURL(url); setBusy(false) }
  }
  return <Dialog>
    <DialogTrigger asChild>
      <Button variant="ghost" size={compact ? "icon-sm" : "sm"} disabled={!wallpaper.key} title="Фон чату" aria-label="Фон чату" className={compact ? undefined : "w-full justify-start"}>
        <Images />
        {!compact && "Фон чату"}
      </Button>
    </DialogTrigger>
    <DialogContent className="sm:max-w-sm">
      <DialogHeader><DialogTitle>Фон чату</DialogTitle><DialogDescription>Цей фон бачите лише ви в цьому браузері.</DialogDescription></DialogHeader>
      <div className="grid grid-cols-2 gap-3">{presets.map(preset =>
        <button key={preset.id} type="button" disabled={busy} aria-pressed={wallpaper.value === preset.id} onClick={() => save(preset.id)} className="rounded-xl text-left outline-offset-4 aria-pressed:ring-2 aria-pressed:ring-foreground">
          <span className="block h-20 rounded-xl bg-cover bg-center" style={{backgroundImage: `url(${preset.src})`}} />
          <span className="block px-2 py-1 text-sm">{preset.name}</span>
        </button>
      )}</div>
      <Button variant="outline" disabled={busy} onClick={pickRandom}><Shuffle />Випадковий фон</Button>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={event => { void upload(event.target.files?.[0]); event.target.value = "" }} />
      <Button disabled={busy} onClick={() => input.current?.click()}>{busy ? "Обробляємо фото…" : "Вибрати своє фото"}</Button>
      <Button variant="ghost" disabled={busy || !wallpaper.value} onClick={() => save(null)}>Повернути стандартний фон</Button>
    </DialogContent>
  </Dialog>
}

export type ChatGif = { id: string; title: string; preview: string; url: string; width: number; height: number }

export function giphyUrl(value: unknown): value is string {
  if (typeof value !== "string") return false
  try {
    const url = new URL(value)
    return url.protocol === "https:" && (url.hostname === "giphy.com" || url.hostname.endsWith(".giphy.com")) && !url.username && !url.password
  } catch { return false }
}

export function parseChatGif(value: unknown): ChatGif | undefined {
  if (!value || typeof value !== "object") return
  const gif = value as Partial<ChatGif>
  if (typeof gif.id !== "string" || !/^[a-z\d_-]{1,100}$/i.test(gif.id) || !giphyUrl(gif.url) || !giphyUrl(gif.preview)) return
  return { id: gif.id, title: typeof gif.title === "string" ? gif.title.slice(0, 180) : "GIF", url: gif.url, preview: gif.preview, width: Math.max(1, Math.min(4096, Number(gif.width) || 200)), height: Math.max(1, Math.min(4096, Number(gif.height) || 200)) }
}

export function gifFavoritesKey(owner: string) { return `lumyn:gif-favorites:${owner}` }

export function readGifFavorites(value: string | null): ChatGif[] {
  try {
    const parsed: unknown = JSON.parse(value ?? "[]")
    if (!Array.isArray(parsed)) return []
    const seen = new Set<string>()
    return parsed.flatMap(item => {
      const gif = parseChatGif(item)
      if (!gif || seen.has(gif.id)) return []
      seen.add(gif.id)
      return [gif]
    }).slice(0, 100)
  } catch { return [] }
}

export async function downloadChatGif(gif: ChatGif, signal?: AbortSignal): Promise<File> {
  if (!giphyUrl(gif.url)) throw new Error("Некоректне посилання GIF")
  const response = await fetch(gif.url, { signal, credentials: "omit", referrerPolicy: "no-referrer" })
  if (!response.ok) throw new Error("Не вдалося завантажити GIF")
  if (Number(response.headers.get("content-length")) > 25 * 1024 * 1024) throw new Error("GIF завеликий: максимум 25 МБ")
  const blob = await response.blob()
  if (!blob.size || blob.size > 25 * 1024 * 1024) throw new Error("GIF завеликий: максимум 25 МБ")
  const signature = new TextDecoder().decode(await blob.slice(0, 6).arrayBuffer())
  if (!/^GIF8[79]a$/.test(signature)) throw new Error("Це не GIF-файл")
  return new File([blob], `giphy-${gif.id}.gif`, { type: "image/gif" })
}

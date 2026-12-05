import { gifFavoritesKey, readGifFavorites, writeGifFavorites, type ChatGif } from "./chat-gifs"

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") { reject(new Error("Сховище GIF недоступне в цьому браузері")); return }
    const request = indexedDB.open("lumyn-favorite-gifs-v1", 1)
    let expired = false
    const timeout = setTimeout(() => { expired = true; reject(new Error("Сховище GIF не відповідає")) }, 3000)
    request.onupgradeneeded = () => request.result.createObjectStore("gifs")
    request.onsuccess = () => { clearTimeout(timeout); if (expired) request.result.close(); else resolve(request.result) }
    request.onerror = request.onblocked = () => { expired = true; clearTimeout(timeout); reject(new Error("Не вдалося відкрити сховище GIF")) }
  })
}

async function access<T>(owner: string, id: string, mode: IDBTransactionMode, run: (store: IDBObjectStore, key: string) => IDBRequest<T>): Promise<T> {
  if (!owner || !/^local-[a-f0-9]{64}$/.test(id)) throw new Error("Некоректна GIF")
  const db = await open()
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction("gifs", mode)
      const request = run(tx.objectStore("gifs"), `${owner}:${id}`)
      tx.oncomplete = () => resolve(request.result)
      tx.onerror = tx.onabort = () => reject(new Error("Не вдалося зберегти GIF. Перевірте вільне місце на пристрої"))
    })
  } finally { db.close() }
}

export async function readSavedGif(owner: string, id: string): Promise<File> {
  const blob = await access(owner, id, "readonly", (store, key) => store.get(key))
  if (!(blob instanceof Blob)) throw new Error("Ця GIF більше не збережена на пристрої. Додайте її знову")
  return new File([blob], `${id}.gif`, { type: "image/gif" })
}

export async function removeSavedGif(owner: string, id: string) {
  await access(owner, id, "readwrite", (store, key) => store.delete(key))
}

export function gifMediaIdentity(value: string) {
  try { const url = new URL(value, "https://lumyn.invalid"); return `${url.origin}${url.pathname}` } catch { return value.slice(0, 1500) }
}

export async function saveGifMedia(owner: string, source: string, origin: string, title = "GIF", width = 200, height = 200, signal?: AbortSignal): Promise<ChatGif> {
  if (!owner) throw new Error("Увійдіть, щоб зберігати GIF")
  const response = await fetch(source, { signal })
  if (!response.ok) throw new Error("Не вдалося завантажити GIF")
  if (Number(response.headers.get("content-length")) > 25 * 1024 * 1024) throw new Error("GIF завеликий: максимум 25 МБ")
  const blob = await response.blob()
  if (!blob.size || blob.size > 25 * 1024 * 1024) throw new Error("GIF завеликий: максимум 25 МБ")
  const bytes = await blob.arrayBuffer()
  if (!/^GIF8[79]a$/.test(new TextDecoder().decode(bytes.slice(0, 6)))) throw new Error("Це не GIF-файл")
  const hash = [...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))].map(value => value.toString(16).padStart(2, "0")).join("")
  if (signal?.aborted) throw new DOMException("Cancelled", "AbortError")
  const id = `local-${hash}`
  const favorites = readGifFavorites(window.localStorage.getItem(gifFavoritesKey(owner)))
  const existing = favorites.find(gif => gif.id === id)
  if (!existing && favorites.length >= 100) throw new Error("В Обраних уже 100 GIF. Приберіть одну, щоб додати нову")
  await access(owner, id, "readwrite", (store, key) => store.put(new Blob([bytes], { type: "image/gif" }), key))
  let gif: ChatGif
  try {
    if (signal?.aborted) throw new DOMException("Cancelled", "AbortError")
    const latest = readGifFavorites(window.localStorage.getItem(gifFavoritesKey(owner)))
    const previous = latest.find(item => item.id === id)
    if (!previous && latest.length >= 100) throw new Error("В Обраних уже 100 GIF. Приберіть одну, щоб додати нову")
    gif = { id, title: title.slice(0, 180), url: `lumyn-gif:${id}`, preview: `lumyn-gif:${id}`, width, height, origins: [...new Set([...(previous?.origins ?? []), origin])].slice(-100) }
    writeGifFavorites(owner, [gif, ...latest.filter(item => item.id !== id)])
  }
  catch (error) {
    let referenced = !!existing
    try { referenced = readGifFavorites(window.localStorage.getItem(gifFavoritesKey(owner))).some(item => item.id === id) } catch {}
    if (!referenced) await removeSavedGif(owner, id).catch(() => {})
    throw error
  }
  return gif
}

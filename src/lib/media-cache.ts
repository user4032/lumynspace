"use client"

export type MediaCacheKind = "photos" | "videos" | "audio" | "files"
export type MediaCacheEntry = { id: string; size: number; created: number; kind: MediaCacheKind; name: string }
export type CacheAuthorization = { url: string; identity: string; name: string; kind?: MediaCacheKind; expiresAt?: number }
let registration: Promise<ServiceWorkerRegistration> | undefined
let identity: { owner: string; sessionId: string } | null = null
let verifiedAt = 0
const approved = new Map<string, CacheAuthorization>()

export function registerMediaWorker() {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator) || !("caches" in globalThis)) return Promise.reject(new Error("Кеш недоступний у цьому браузері."))
  return registration ??= (async()=>{
    let timeout:ReturnType<typeof setTimeout>|undefined
    try{return await Promise.race([navigator.serviceWorker.register("/sw.js",{type:"module",updateViaCache:"none"}).then(()=>navigator.serviceWorker.ready),new Promise<never>((_,reject)=>{timeout=setTimeout(()=>reject(new Error("Кеш ще запускається. Спробуйте за кілька секунд.")),4000)})])}
    finally{clearTimeout(timeout)}
  })().catch(error=>{registration=undefined;throw error})
}
async function worker() { const current=await registerMediaWorker();return navigator.serviceWorker.controller ?? current.active }
export async function mediaCacheCommand<T>(type: string, data: object = {}): Promise<T> {
  const target = await worker()
  if (!target) throw new Error("Кеш ще запускається. Спробуйте за кілька секунд.")
  if (["LUMYN_CACHE_LIST","LUMYN_CACHE_CLEAR"].includes(type) && identity) target.postMessage({type:"LUMYN_CACHE_SESSION",...identity,verifiedAt})
  return new Promise((resolve, reject) => {
    const channel = new MessageChannel()
    const timeout = setTimeout(() => { channel.port1.close(); reject(new Error("Кеш ще запускається. Спробуйте ще раз.")) }, 5000)
    channel.port1.onmessage = event => {
      clearTimeout(timeout); channel.port1.close()
      if (event.data?.ok) resolve(event.data as T)
      else reject(new Error(event.data?.error || "Не вдалося прочитати кеш."))
    }
    target.postMessage({ type, ...data }, [channel.port2])
  })
}
export async function setMediaCacheSession(next: typeof identity) {
  if (identity?.owner !== next?.owner || identity?.sessionId !== next?.sessionId) approved.clear()
  identity = next
  verifiedAt = next ? Date.now() : 0
  await mediaCacheCommand("LUMYN_CACHE_SESSION", next ? {...next,verifiedAt} : {}).catch(() => {})
}
export async function authorizeMediaCache(owner: string, items: CacheAuthorization[]) {
  if (identity?.owner !== owner) return
  for (const item of items) { approved.set(item.url, item); if (approved.size > 1000) approved.delete(approved.keys().next().value!) }
  await mediaCacheCommand("LUMYN_CACHE_AUTHORIZE", { owner, items }).catch(() => {})
}
export async function replayMediaCacheSession() {
  await mediaCacheCommand("LUMYN_CACHE_SESSION", identity ? {...identity,verifiedAt} : {}).catch(() => {})
  if (identity && approved.size) await mediaCacheCommand("LUMYN_CACHE_AUTHORIZE", { owner: identity.owner, items: [...approved.values()] }).catch(() => {})
}
export function answerMediaCacheAuthorization(event: MessageEvent) {
  if(event.data?.type!=="LUMYN_CACHE_NEED_AUTH" || !event.ports?.[0])return
  const fresh=identity && Date.now()-verifiedAt < 90000
  event.ports[0].postMessage(fresh?{...identity,verifiedAt,items:[...approved.values()].filter(item=>(item.expiresAt??0)>Date.now())}:{})
}
export async function clearPrivateMediaCache() {
  await setMediaCacheSession(null)
  try { for (const key of await caches.keys()) if (key.startsWith("lumyn-media-v1-user-")) await caches.delete(key) } catch {}
}
export function subscribeMediaCache(callback: () => void) {
  if (!("serviceWorker" in navigator)) return () => {}
  const listener = (event: MessageEvent) => { if (event.data?.type === "LUMYN_CACHE_CHANGED") callback() }
  navigator.serviceWorker.addEventListener("message", listener)
  return () => navigator.serviceWorker.removeEventListener("message", listener)
}
export async function prefetchMediaCache(url: string) {
  try { (await worker())?.postMessage({type:"LUMYN_CACHE_PREFETCH",url}) } catch {}
}

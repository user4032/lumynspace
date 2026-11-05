export const CACHE_PREFIX = 'lumyn-media-v1-'
export const PUBLIC_SCOPE = 'public'
export const MAX_CACHE_BYTES = 256 * 1024 * 1024
export const MAX_FILE_BYTES = 64 * 1024 * 1024
export const MAX_AGE_MS = 7 * 86400000
export const MEDIA_KINDS = ['photos','videos','audio','files']

export function cacheScope(owner) { return typeof owner === 'string' && /^[a-z\d_-]{1,80}$/i.test(owner) ? `user-${owner}` : null }
export function mediaKind(type) {
  if (/^(text\/html|application\/xhtml\+xml|(?:application|text)\/javascript)/i.test(type)) return null
  return type.startsWith('image/') ? 'photos' : type.startsWith('video/') ? 'videos' : type.startsWith('audio/') ? 'audio' : 'files'
}
export async function mediaKey(identity, scope, origin) {
  const bytes = new TextEncoder().encode(`${scope}\n${identity}`)
  const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(n => n.toString(16).padStart(2,'0')).join('')
  return `${origin}/__lumyn_media_cache/${hash}`
}
export function entryMeta(cacheName, request, response) {
  const size = Number(response.headers.get('x-lumyn-size')), created = Number(response.headers.get('x-lumyn-created'))
  const kind = response.headers.get('x-lumyn-kind')
  if (!MEDIA_KINDS.includes(kind) || !Number.isFinite(size) || size <= 0 || size > MAX_FILE_BYTES || !created) return null
  let name = 'Медіафайл'
  try { name = decodeURIComponent(response.headers.get('x-lumyn-name') || '') || name } catch {}
  return { id: `${cacheName}|${request.url}`, cacheName, key: request.url, size, created, kind, name }
}
export async function listMedia(scopes, storage = caches) {
  const entries = []
  for (const scope of scopes) {
    const name = CACHE_PREFIX + scope, cache = await storage.open(name)
    for (const request of await cache.keys()) {
      const response = await cache.match(request)
      if (!response) continue
      const meta = entryMeta(name, request, response)
      if (!meta || Date.now() - meta.created > MAX_AGE_MS) { await cache.delete(request); continue }
      entries.push(meta)
    }
  }
  return entries.sort((a,b) => b.created - a.created)
}
export async function clearMedia(scopes, { ids, kinds } = {}, storage = caches) {
  const entries = await listMedia(scopes, storage)
  let count = 0
  for (const entry of entries) {
    if (ids && !ids.includes(entry.id) || kinds && !kinds.includes(entry.kind)) continue
    if (await (await storage.open(entry.cacheName)).delete(entry.key)) count++
  }
  return count
}
export async function trimMedia(storage = caches) {
  const scopes = (await storage.keys()).filter(name => name.startsWith(CACHE_PREFIX)).map(name => name.slice(CACHE_PREFIX.length))
  const entries = await listMedia(scopes, storage)
  let total = entries.reduce((sum, entry) => sum + entry.size, 0)
  for (const entry of entries.reverse()) {
    if (total <= MAX_CACHE_BYTES) break
    await (await storage.open(entry.cacheName)).delete(entry.key)
    total -= entry.size
  }
}
async function boundedBody(response) {
  if (Number(response.headers.get('content-length')) > MAX_FILE_BYTES || !response.body) return null
  const reader = response.body.getReader(), chunks = []
  let size = 0
  try {
    for (;;) {
      const {done,value} = await reader.read()
      if (done) break
      size += value.length
      if (size > MAX_FILE_BYTES) { await reader.cancel(); return null }
      chunks.push(value)
    }
  } finally { reader.releaseLock() }
  if (!size) return null
  return new Blob(chunks, { type: response.headers.get('content-type') || 'application/octet-stream' })
}
export async function putMedia(scope, key, response, {name, kind} = {}, isCurrent = () => true, storage = caches) {
  if (response.status !== 200 || response.type === 'opaque') return false
  const type = response.headers.get('content-type') || 'application/octet-stream'
  const detected = mediaKind(type)
  if (!detected || !isCurrent()) return false
  const blob = await boundedBody(response)
  if (!blob || !isCurrent()) return false
  const headers = new Headers(response.headers)
  for (const header of ['set-cookie','content-encoding','content-range']) headers.delete(header)
  headers.set('content-length',String(blob.size))
  headers.set('x-lumyn-size',String(blob.size))
  headers.set('x-lumyn-created',String(Date.now()))
  headers.set('x-lumyn-kind',MEDIA_KINDS.includes(kind) ? kind : detected)
  headers.set('x-lumyn-name',encodeURIComponent((name || 'Медіафайл').slice(0,200)))
  const cache = await storage.open(CACHE_PREFIX + scope)
  await cache.put(key, new Response(blob, { headers }))
  if (!isCurrent()) { await cache.delete(key); return false }
  await trimMedia(storage)
  return true
}
export async function getMedia(scope, key, requestHeaders = new Headers(), storage = caches) {
  const cache = await storage.open(CACHE_PREFIX + scope), response = await cache.match(key)
  if (!response) return null
  const meta = entryMeta(CACHE_PREFIX + scope, new Request(key), response)
  if (!meta || Date.now() - meta.created > MAX_AGE_MS) { await cache.delete(key); return null }
  const headers = new Headers(response.headers)
  for (const name of [...headers.keys()]) if (name.startsWith('x-lumyn-')) headers.delete(name)
  const range = requestHeaders.get('range')
  if (!range) return new Response(response.body, { headers })
  const match = /^bytes=(\d*)-(\d*)$/.exec(range)
  if (!match || !match[1] && !match[2]) return null
  const blob = await response.blob(), size = blob.size
  const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]))
  const end = match[1] ? Math.min(size - 1, match[2] ? Number(match[2]) : size - 1) : size - 1
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || start >= size || end < start) return new Response(null, { status:416, headers:{'Content-Range':`bytes */${size}`} })
  headers.set('content-range',`bytes ${start}-${end}/${size}`)
  headers.set('content-length',String(end-start+1))
  headers.set('accept-ranges','bytes')
  return new Response(blob.slice(start,end+1), { status:206, headers })
}

"use client"

import { useEffect, useState } from "react"
import { getSupabaseBrowserClient } from "@/lib/supabase/client"
import type { ChatAttachment } from "@/types"
import { authorizeMediaCache, type CacheAuthorization, type MediaCacheKind } from "@/lib/media-cache"

export const CHAT_BUCKET = "chat-files"
export const CHAT_FILE_LIMIT = 25 * 1024 * 1024
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"]

export {LEGACY_IMAGE_RE} from "./message-text"

export function formatBytes(n: number) {
  if (n < 1024) return `${n} Б`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} КБ`
  return `${(n / 1024 / 1024).toFixed(1)} МБ`
}

function imageDims(file: File): Promise<{ width?: number; height?: number }> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file)
    const img = new window.Image()
    img.onload = () => {
      resolve({ width: img.naturalWidth, height: img.naturalHeight })
      URL.revokeObjectURL(url)
    }
    img.onerror = () => {
      resolve({})
      URL.revokeObjectURL(url)
    }
    img.src = url
  })
}

export async function uploadChatFile(
  conversationId: string,
  file: File,
  opts?: { duration?: number }
): Promise<{ ok: true; attachment: ChatAttachment } | { ok: false; error: string }> {
  const supabase = getSupabaseBrowserClient()
  if (!supabase) return { ok: false, error: "Вкладення доступні лише з Supabase" }
  if (file.size > CHAT_FILE_LIMIT) return { ok: false, error: "Файл завеликий (максимум 25 МБ)" }
  const { data: claims } = await supabase.auth.getClaims()
  const uid = claims?.claims?.sub as string | undefined
  if (!uid) return { ok: false, error: "Увійдіть" }
  const safe = file.name.normalize("NFKD").replace(/[^\w.\-]+/g, "_").slice(-80) || "file"
  const path = `${conversationId}/${uid}/${crypto.randomUUID()}-${safe}`
  const mime = file.type || "application/octet-stream"
  const { error } = await supabase.storage.from(CHAT_BUCKET).upload(path, file, { contentType: mime, upsert: false })
  if (error) return { ok: false, error: /bucket/i.test(error.message) ? "Сховище чату ще не налаштоване (apply-pending-3.sql)" : error.message }
  const isImage = IMAGE_TYPES.includes(mime)
  const isAudio = mime.startsWith("audio/")
  return {
    ok: true,
    attachment: {
      kind: isImage ? "image" : isAudio ? "audio" : "file",
      path,
      name: file.name.slice(0, 200),
      size: file.size,
      mime,
      ...(isImage ? await imageDims(file) : {}),
      ...(isAudio && opts?.duration ? { duration: Math.round(opts.duration) } : {}),
    },
  }
}

const cache = new Map<string, { url: string; exp: number; owner: string; sessionId: string }>()
let cacheGeneration = 0
function cacheAuthorizations(metadata: string, urls: Record<string,string>, owner: string, sessionId: string): CacheAuthorization[] {
  const details=JSON.parse(metadata) as {path:string;name?:string;mime:string}[]
  return details.flatMap(item=>{
    const entry=cache.get(item.path)
    if(!entry || entry.owner!==owner || entry.sessionId!==sessionId || entry.url!==urls[item.path] || entry.exp<=Date.now())return []
    const kind:MediaCacheKind=item.mime.startsWith("image/")?"photos":item.mime.startsWith("video/")?"videos":item.mime.startsWith("audio/")?"audio":"files"
    return [{url:entry.url,identity:`chat-files/${item.path}`,name:item.name||"Вкладення",expiresAt:entry.exp,kind}]
  })
}
export function useSignedUrls(items: (string | ChatAttachment)[]): Record<string, string> {
  const paths = items.map(item => typeof item === "string" ? item : item.path)
  const metadata = JSON.stringify(items.map(item => typeof item === "string" ? {path:item,name:item.split("/").at(-1),mime:""} : {path:item.path,name:item.name,mime:item.mime}))
  const key = [...new Set(paths.filter(Boolean))].sort().join("|")
  const [urls, setUrls] = useState<Record<string, string>>({})
  const [refresh, setRefresh] = useState(0)
  const [ready, setReady] = useState(0)
  useEffect(() => {const listener=()=>setReady(value=>value+1);window.addEventListener("lumyn:cache-ready",listener);return()=>window.removeEventListener("lumyn:cache-ready",listener)},[])
  useEffect(() => {
    const client=getSupabaseBrowserClient()
    if(!client || !Object.keys(urls).length)return
    let cancelled=false
    void client.auth.getClaims().then(async ({data})=>{
      const owner=data?.claims?.sub,sessionId=data?.claims?.session_id
      if(!owner||typeof sessionId!=="string"||cancelled)return
      await authorizeMediaCache(owner,cacheAuthorizations(metadata,urls,owner,sessionId))
    }).catch(()=>{})
    return()=>{cancelled=true}
  },[urls,metadata,ready])
  useEffect(() => {
    const client = getSupabaseBrowserClient()
    const subscription = client?.auth.onAuthStateChange(() => {
      cacheGeneration++
      cache.clear()
      setUrls({})
      setRefresh((value) => value + 1)
    })
    const timer = setInterval(() => {
      for (const [path, item] of cache) if (item.exp <= Date.now()) cache.delete(path)
      setRefresh((value) => value + 1)
    }, 30000)
    return () => { clearInterval(timer); subscription?.data.subscription.unsubscribe() }
  }, [])
  useEffect(() => {
    const generation=cacheGeneration
    const list = key ? key.split("|") : []
    const fresh: Record<string, string> = {}
    let cancelled = false
    const supabase = getSupabaseBrowserClient()
    void (async()=>{
        if(!supabase){if(!cancelled)setUrls({});return}
        const {data:initial}=await supabase.auth.getClaims()
        const owner=initial?.claims?.sub,sessionId=initial?.claims?.session_id
        if(cancelled||generation!==cacheGeneration)return
        if(!owner||typeof sessionId!=="string"){setUrls({});return}
        const now=Date.now()
        const missing=list.filter(path=>{
          const entry=cache.get(path)
          if(entry&&entry.exp>now&&entry.owner===owner&&entry.sessionId===sessionId){fresh[path]=entry.url;return false}
          return true
        })
        if(missing.length){
          const {data}=await supabase.storage.from(CHAT_BUCKET).createSignedUrls(missing,300)
          const {data:current}=await supabase.auth.getClaims()
          if(cancelled||generation!==cacheGeneration||current?.claims?.sub!==owner||current?.claims?.session_id!==sessionId)return
          for (const r of data ?? []) {
            if (r.path && r.signedUrl) {
              cache.set(r.path, { url: r.signedUrl, exp: now + 240000, owner, sessionId })
              fresh[r.path] = r.signedUrl
            }
          }
        }
        await authorizeMediaCache(owner,cacheAuthorizations(metadata,fresh,owner,sessionId))
        if (!cancelled && generation===cacheGeneration) setUrls(fresh)
      })().catch(() => { if (!cancelled && generation===cacheGeneration) setUrls(fresh) })
    return () => {
      cancelled = true
    }
  }, [key, refresh, metadata])
  return urls
}

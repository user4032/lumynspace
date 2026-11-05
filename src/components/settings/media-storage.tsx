"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { FileText, HardDrive, ImageIcon, Loader2, Music2, RefreshCw, Trash2, Video } from "lucide-react"
import { Button } from "@/components/ui/button"
import { confirm } from "@/components/ui/confirm-dialog"
import { mediaCacheCommand, subscribeMediaCache, type MediaCacheEntry, type MediaCacheKind } from "@/lib/media-cache"
import { formatBytes } from "@/lib/chat-files"
import { toast } from "sonner"

const kinds = [{key:"photos",label:"Фото",icon:ImageIcon},{key:"videos",label:"Відео",icon:Video},{key:"audio",label:"Аудіо",icon:Music2},{key:"files",label:"Файли",icon:FileText}] as const
export function MediaStorage() {
  const [entries,setEntries]=useState<MediaCacheEntry[]>([]),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState("")
  const [selected,setSelected]=useState<Set<string>>(new Set()),[filter,setFilter]=useState<MediaCacheKind|"all">("all"),[limit,setLimit]=useState(40)
  const request=useRef(0)
  const load=useCallback(async()=>{
    const current=++request.current
    try {const result=await mediaCacheCommand<{entries:MediaCacheEntry[]}>("LUMYN_CACHE_LIST");if(current!==request.current)return;setEntries(result.entries);setSelected(previous=>new Set([...previous].filter(id=>result.entries.some(entry=>entry.id===id))));setError("")}
    catch(failure){if(current===request.current)setError(failure instanceof Error?failure.message:"Кеш недоступний у цьому браузері.")}
    finally{if(current===request.current)setLoading(false)}
  },[])
  const invalidate=useCallback(()=>{request.current++},[])
  useEffect(()=>{const timer=setTimeout(()=>{void load()},0);const unsubscribe=subscribeMediaCache(()=>{void load()});return()=>{invalidate();clearTimeout(timer);unsubscribe()}},[load,invalidate])
  const total=entries.reduce((sum,entry)=>sum+entry.size,0)
  const filtered=useMemo(()=>filter==="all"?entries:entries.filter(entry=>entry.kind===filter),[entries,filter])
  const clear=async(options:{ids?:string[];kinds?:MediaCacheKind[]}={})=>{
    if(busy)return
    if(!await confirm({title:options.ids?"Очистити вибрані файли?":options.kinds?"Очистити цей тип кешу?":"Очистити весь кеш Lumyn?",description:"Буде видалено локальні копії на цьому пристрої. Оригінали в дописах і чатах залишаться доступними.",confirmText:"Очистити",destructive:true}))return
    setBusy(true)
    try{await mediaCacheCommand("LUMYN_CACHE_CLEAR",options);setSelected(new Set());await load();toast.success("Кеш очищено")}
    catch{toast.error("Не вдалося очистити кеш. Спробуйте ще раз.")}
    finally{setBusy(false)}
  }
  return <section className="space-y-5">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-xl font-semibold">Дані та кеш</h2><p className="mt-2 text-sm leading-6 text-muted-foreground">Кеш Lumyn у цьому браузері прискорює повторне відкриття медіа. До 256 МБ, до 64 МБ на файл, зберігання до 7 днів.</p></div><Button variant="outline" size="icon" aria-label="Оновити дані кешу" title="Оновити дані кешу" disabled={loading||busy} onClick={()=>void load()}><RefreshCw className={loading?"animate-spin":""}/></Button></div>
    <div className="rounded-2xl border bg-card/50 p-5"><div className="flex items-center gap-3"><HardDrive className="size-6 text-brand"/><div><p className="text-2xl font-semibold tabular-nums">{formatBytes(total)}</p><p className="text-xs text-muted-foreground">{entries.length} файлів у керованому кеші Lumyn</p></div></div><div className="mt-4 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-brand transition-[width] motion-reduce:transition-none" style={{width:`${Math.min(100,total/(256*1024*1024)*100)}%`}}/></div></div>
    {error&&<p role="alert" className="rounded-xl border p-4 text-sm text-destructive">{error}</p>}
    <div className="grid gap-3 sm:grid-cols-2">{kinds.map(kind=>{const items=entries.filter(entry=>entry.kind===kind.key);return <div key={kind.key} className="flex items-center gap-3 rounded-2xl border p-4"><kind.icon className="size-5 text-muted-foreground"/><button type="button" className="min-w-0 flex-1 text-left" onClick={()=>{setFilter(kind.key);setLimit(40)}}><span className="block text-sm font-medium">{kind.label}</span><span className="text-xs text-muted-foreground">{formatBytes(items.reduce((sum,item)=>sum+item.size,0))} · {items.length}</span></button><Button variant="ghost" size="icon-sm" title={`Очистити кеш: ${kind.label}`} aria-label={`Очистити кеш: ${kind.label}`} disabled={busy||!items.length} onClick={()=>void clear({kinds:[kind.key]})}><Trash2/></Button></div>})}</div>
    <div className="flex flex-wrap gap-2"><Button variant={filter==="all"?"secondary":"ghost"} size="sm" onClick={()=>{setFilter("all");setLimit(40)}}>Усі файли</Button>{kinds.map(kind=><Button key={kind.key} variant={filter===kind.key?"secondary":"ghost"} size="sm" onClick={()=>{setFilter(kind.key);setLimit(40)}}>{kind.label}</Button>)}</div>
    {loading?<p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin"/>Читаємо кеш…</p>:<div className="overflow-hidden rounded-2xl border">{filtered.slice(0,limit).map(entry=><label key={entry.id} className="flex cursor-pointer items-center gap-3 border-b px-4 py-3 last:border-b-0 hover:bg-muted/40"><input type="checkbox" className="size-4 accent-current" checked={selected.has(entry.id)} onChange={event=>setSelected(previous=>{const next=new Set(previous);if(event.target.checked)next.add(entry.id);else next.delete(entry.id);return next})}/><span className="min-w-0 flex-1 truncate text-sm">{entry.name}</span><span className="shrink-0 text-xs text-muted-foreground">{formatBytes(entry.size)}</span></label>)}{!filtered.length&&<p className="p-6 text-center text-sm text-muted-foreground">Кеш цього типу поки порожній.</p>}</div>}
    {filtered.length>limit&&<Button variant="outline" onClick={()=>setLimit(value=>value+40)}>Показати ще</Button>}
    <div className="flex flex-wrap gap-2"><Button variant="outline" disabled={busy||!selected.size} onClick={()=>void clear({ids:[...selected]})}>{busy?<Loader2 className="animate-spin"/>:<Trash2/>}Очистити вибрані ({selected.size})</Button><Button variant="outline" disabled={busy||!entries.length} onClick={()=>void clear()}><Trash2/>Очистити все</Button></div>
    <p className="text-xs leading-5 text-muted-foreground">Тут відображається кеш, яким керує Lumyn. Браузер також має власний HTTP-кеш. Приватні вкладення зберігаються окремо для акаунта й очищаються при виході. Браузер може автоматично звільняти місце.</p>
  </section>
}

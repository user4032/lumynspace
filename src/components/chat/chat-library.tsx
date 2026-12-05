"use client"

import { useEffect, useRef, useState } from "react"
import { FileText, Images, Loader2, Search } from "lucide-react"
import Image from "@/components/media-image"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { CachedDownload } from "@/components/cached-download"
import { searchChatLibrary } from "@/lib/actions/chat-library"
import { libraryItems, type LibraryKind } from "@/lib/chat-library"
import { useSignedUrls, formatBytes } from "@/lib/chat-files"
import { formatFullDate } from "@/lib/format"
import { useI18n } from "@/lib/i18n/context"
import type { ChatCursor } from "@/lib/chat-history"
import type { Message } from "@/types"
import { PhotoTrigger } from "@/components/feed/photo-trigger"

export function ChatLibrary({ conversationId, ownerId, compact = false }: { conversationId: string; ownerId: string; compact?: boolean }) {
  const [open,setOpen] = useState(false)
  return <><Button variant={compact ? "ghost" : "outline"} size={compact ? "icon-sm" : "sm"} aria-label="Медіатека розмови" title={compact ? "Медіатека розмови" : undefined} className={compact ? "" : "w-full"} onClick={() => setOpen(true)}><Images/>{!compact && "Медіа, файли й посилання"}</Button><Dialog open={open} onOpenChange={setOpen}>{open && <LibraryContent conversationId={conversationId} ownerId={ownerId}/>}</Dialog></>
}
const tabs: { key: LibraryKind; label: string }[] = [{key:"photos",label:"Фото"},{key:"videos",label:"Відео"},{key:"files",label:"Файли"},{key:"links",label:"Посилання"}]
function LibraryContent({conversationId,ownerId}: {conversationId: string; ownerId: string}) {
  const {locale} = useI18n()
  const [kind,setKind] = useState<LibraryKind>("photos"), [query,setQuery] = useState("")
  const [messages,setMessages] = useState<Message[]>([]), [cursor,setCursor] = useState<ChatCursor | null>(null), [more,setMore] = useState(false)
  const [busy,setBusy] = useState(false), [error,setError] = useState(""), [loaded,setLoaded] = useState("")
  const [retry,setRetry] = useState(0), generation = useRef({active:false}), key = `${ownerId}:${conversationId}:${kind}:${query.trim()}`
  useEffect(() => {
    const request = {active:true}; generation.current = request
    const timer = setTimeout(() => {
      setBusy(true); setError("")
      void searchChatLibrary(conversationId,kind,query,null,ownerId).then(result => {
        if (!request.active) return
        if (result.ok) { setMessages(result.data.messages); setCursor(result.data.cursor); setMore(result.data.more) }
        else { setMessages([]); setMore(false); setError(result.error) }
        setLoaded(key)
      }).catch(() => { if (request.active) { setError("Не вдалося завантажити медіатеку"); setLoaded(key); setMessages([]); setMore(false) } }).finally(() => { if (request.active) setBusy(false) })
    },200)
    return () => { clearTimeout(timer); request.active = false }
  },[conversationId,kind,query,ownerId,key,retry])
  const loadMore = async () => {
    if (busy || loaded !== key || !cursor) return
    const request = generation.current; setBusy(true); setError("")
    try { const result = await searchChatLibrary(conversationId,kind,query,cursor,ownerId); if (!request.active) return; if (!result.ok) setError(result.error); else { setMessages(rows => [...rows,...result.data.messages.filter(m => !rows.some(row => row.id === m.id))]); setCursor(result.data.cursor); setMore(result.data.more) } }
    catch { if (request.active) setError("Не вдалося завантажити наступну сторінку") }
    finally { if (request.active) setBusy(false) }
  }
  const shown = loaded === key ? libraryItems(messages,kind,query) : []
  const urls = useSignedUrls(shown.flatMap(item => item.attachment ? [item.attachment] : [])), loading = busy || loaded !== key
  return <DialogContent className="flex max-h-[85dvh] flex-col gap-3 overflow-hidden rounded-2xl p-4 sm:max-w-2xl">
    <DialogHeader><DialogTitle>Медіатека розмови</DialogTitle><DialogDescription>Фото, відео, файли та посилання з усієї історії.</DialogDescription></DialogHeader>
    <div role="tablist" aria-label="Тип матеріалів" className="grid grid-cols-4 gap-1 rounded-xl bg-muted/60 p-1">{tabs.map((tab,index) => <button type="button" role="tab" key={tab.key} aria-selected={kind === tab.key} tabIndex={kind === tab.key ? 0 : -1} onClick={() => setKind(tab.key)} onKeyDown={event => { if (!["ArrowLeft","ArrowRight","Home","End"].includes(event.key)) return; event.preventDefault(); const next = event.key === "Home" ? 0 : event.key === "End" ? 3 : (index + (event.key === "ArrowRight" ? 1 : 3)) % 4; setKind(tabs[next].key); (event.currentTarget.parentElement?.children[next] as HTMLElement)?.focus() }} className={`h-10 rounded-lg text-xs font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring ${kind === tab.key ? "bg-background text-foreground" : "text-muted-foreground"}`}>{tab.label}</button>)}</div>
    <label className="flex h-10 shrink-0 items-center gap-2 rounded-lg border px-3"><Search className="size-4 shrink-0 text-muted-foreground"/><input aria-label="Пошук у медіатеці" placeholder="Назва файла, текст або посилання" maxLength={120} value={query} onChange={event => setQuery(event.target.value)} className="min-w-0 flex-1 bg-transparent text-[16px] outline-none sm:text-sm"/></label>
    <div role="tabpanel" className="min-h-32 overflow-y-auto overscroll-contain" aria-busy={loading}>
      {loaded === key && error && <div role="alert" className="py-4 text-center text-sm text-muted-foreground">{error}<Button variant="ghost" size="sm" className="ml-2" onClick={() => setRetry(value => value+1)}>Повторити</Button></div>}
      {!shown.length && !error && <p role="status" className="py-10 text-center text-sm text-muted-foreground">{loading ? "Завантаження…" : query.trim() ? "Нічого не знайдено" : "Тут поки немає матеріалів"}</p>}
      <ul className={kind === "photos" || kind === "videos" ? "grid grid-cols-2 gap-2 sm:grid-cols-3" : "space-y-1"}>{shown.map(item => {
        const url = item.url ?? (item.attachment ? urls[item.attachment.path] : undefined)
        return <li key={item.id} className="min-w-0 overflow-hidden rounded-xl bg-subtle p-2">
          {kind === "photos" ? (
            url ? (
              <PhotoTrigger src={url} name={item.name} className="block w-full cursor-zoom-in">
                <Image src={url} alt={item.name} width={240} height={180} unoptimized loading="lazy" className="aspect-square w-full rounded-lg object-cover" />
              </PhotoTrigger>
            ) : <div className="grid aspect-square place-items-center rounded-lg bg-muted"><Loader2 className="size-4 animate-spin" /></div>
          ) : kind === "videos" ? url ? <video src={url} controls preload="none" className="aspect-square w-full rounded-lg bg-black object-contain" aria-label={item.name}/> : <div className="aspect-square bg-muted"/> : kind === "files" ? <CachedDownload name={item.name} url={url} className="flex min-h-11 items-center gap-2 text-sm"><FileText className="size-4 shrink-0"/><span className="min-w-0 truncate">{item.name}</span><span className="ml-auto shrink-0 text-xs text-muted-foreground">{formatBytes(item.attachment?.size ?? 0)}</span></CachedDownload> : <a href={url} target="_blank" rel="noopener noreferrer" className="block min-h-11 truncate text-sm underline-offset-4 hover:underline"><span className="block font-medium">{item.name}</span><span className="text-xs text-muted-foreground">{url}</span></a>}
          <time dateTime={item.createdAt} className="mt-1 block truncate text-[11px] text-muted-foreground">{formatFullDate(item.createdAt,locale)}</time>
        </li>
      })}</ul>
      {loaded === key && more && <Button variant="ghost" className="mt-3 w-full" disabled={loading} onClick={() => void loadMore()}>{loading && <Loader2 className="animate-spin"/>}Завантажити ще</Button>}
    </div>
  </DialogContent>
}

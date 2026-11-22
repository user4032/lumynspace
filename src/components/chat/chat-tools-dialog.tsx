"use client"

import { useEffect, useRef, useState } from "react"
import { CalendarDays, Loader2, Pin, Search, X } from "lucide-react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { searchChatMessages } from "@/lib/actions/chat-tools"
import { formatFullDate } from "@/lib/format"
import { chatSearchDateRange, chatSearchPreview, type ChatSearch } from "@/lib/chat-message-tools"
import type { Conversation, Message } from "@/types"

export function ChatToolsDialog({ mode, onClose, conversation, conversationId, meId, pins, pinsError, canPin, onJump, onUnpin }: {
  mode: "search" | "pins" | null; onClose: () => void; conversation: Conversation; conversationId: string; meId: string; pins: Message[]; pinsError: boolean; canPin: boolean;
  onJump: (message: Message) => void; onUnpin: (message: Message) => void
}) {
  const [query, setQuery] = useState("")
  const [kind, setKind] = useState<ChatSearch["kind"]>("all")
  const [from, setFrom] = useState("")
  const [until, setUntil] = useState("")
  const [dates, setDates] = useState(false)
  const [messages, setMessages] = useState<Message[]>([])
  const [more, setMore] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [retry, setRetry] = useState(0)
  const generation = useRef(0)
  const filters = (): ChatSearch => {
    return { query, kind, ...chatSearchDateRange(from,until) }
  }

  useEffect(() => {
    const current = ++generation.current
    if (mode !== "search") return
    const timer = setTimeout(() => {
      setBusy(true)
      setError("")
      let range: Pick<ChatSearch,"from"|"until">
      try { range = chatSearchDateRange(from,until) } catch(error) { setError(error instanceof Error?error.message:"Перевірте дати");setBusy(false);return }
      void searchChatMessages(conversationId, { query, kind, ...range }).then(result => {
        if (generation.current !== current) return
        if (result.ok) { setMessages(result.data.messages); setMore(result.data.more) }
        else { setError(result.error); setMessages([]); setMore(false) }
      }).catch(() => { if (generation.current === current) setError("Не вдалося виконати пошук. Перевірте з’єднання") }).finally(() => { if (generation.current === current) setBusy(false) })
    }, 250)
    return () => { clearTimeout(timer); generation.current = current + 1 }
  }, [mode, query, kind, from, until, conversationId, retry])

  const loadMore = async () => {
    const last = messages.at(-1), current = generation.current
    if (!last || busy) return
    setBusy(true)
    try {
      const result = await searchChatMessages(conversationId, { ...filters(), cursor: { id: last.id, at: last.createdAt } })
      if (current !== generation.current) return
      if (result.ok) { setMessages(rows => [...rows, ...result.data.messages.filter(message => !rows.some(row => row.id === message.id))]); setMore(result.data.more) }
      else setError(result.error)
    } catch { if (current === generation.current) setError("Не вдалося завантажити наступні результати") }
    finally { if (current === generation.current) setBusy(false) }
  }
  const shown = mode === "pins" ? pins : messages
  return <Dialog open={mode !== null} onOpenChange={open => { if (!open) onClose() }}>
    <DialogContent className="flex max-h-[min(720px,85dvh)] flex-col gap-3 overflow-hidden rounded-2xl p-4 sm:max-w-lg">
      <DialogHeader className="pr-8"><DialogTitle>{mode === "pins" ? "Закріплені повідомлення" : "Пошук у розмові"}</DialogTitle><DialogDescription>{mode === "pins" ? "Видимі всім учасникам цієї розмови" : "Шукайте в усій історії та переходьте до потрібного місця"}</DialogDescription></DialogHeader>
      {mode === "search" && <>
        <label className="flex h-10 shrink-0 items-center gap-2 rounded-lg border px-3 focus-within:ring-2 focus-within:ring-ring"><Search className="size-4 text-muted-foreground"/><input autoFocus value={query} maxLength={200} onChange={e => setQuery(e.target.value)} aria-label="Текст повідомлення" placeholder="Слово або фраза" className="min-w-0 flex-1 bg-transparent text-sm outline-none"/>{query && <button type="button" onClick={() => setQuery("")} aria-label="Очистити пошук"><X className="size-4"/></button>}</label>
        <div className="flex items-center gap-2"><select aria-label="Тип вкладення" value={kind} onChange={e => setKind(e.target.value as ChatSearch["kind"])} className="h-9 min-w-0 flex-1 rounded-lg border bg-background px-2 text-sm"><option value="all">Усі повідомлення</option><option value="image">Фото</option><option value="audio">Голосові</option><option value="file">Файли та відео</option></select><Button variant="outline" size="sm" aria-pressed={dates} onClick={() => setDates(v => !v)}><CalendarDays/>Дата</Button></div>
        {dates && <div className="grid grid-cols-2 gap-3"><label className="min-w-0 text-xs text-muted-foreground">Від<input aria-label="Шукати від дати" type="date" value={from} max={until || undefined} onChange={e => setFrom(e.target.value)} className="mt-1 h-9 w-full min-w-0 rounded-lg border bg-background px-2 text-foreground"/></label><label className="min-w-0 text-xs text-muted-foreground">До<input aria-label="Шукати до дати" type="date" value={until} min={from || undefined} onChange={e => setUntil(e.target.value)} className="mt-1 h-9 w-full min-w-0 rounded-lg border bg-background px-2 text-foreground"/></label></div>}
      </>}
      <div className="min-h-20 overflow-y-auto overscroll-contain" aria-busy={busy}>
        {(error || mode === "pins" && pinsError) ? <div role="alert" className="py-8 text-center text-sm text-muted-foreground">{error || "Не вдалося завантажити закріплення"}{mode === "search" && <Button variant="ghost" size="sm" className="mt-2" onClick={() => setRetry(v => v + 1)}>Спробувати знову</Button>}</div> : <>
          {!shown.length && <p className="py-10 text-center text-sm text-muted-foreground">{busy ? "Шукаємо…" : mode === "pins" ? "Тут будуть важливі повідомлення" : "Нічого не знайдено"}</p>}
          <ul className="space-y-1">{shown.map(message => <li key={message.id} className="flex items-center rounded-lg hover:bg-muted/70"><button type="button" className="min-w-0 flex-1 rounded-lg p-3 text-left focus-visible:ring-2 focus-visible:ring-ring" onClick={() => { onClose(); onJump(message) }}><span className="flex items-center justify-between gap-2 text-xs text-muted-foreground"><span className="truncate font-medium text-foreground">{message.senderId === meId ? "Ви" : conversation.group?.members.find(m => m.id === message.senderId)?.name || conversation.user.name}</span><time dateTime={message.createdAt} className="shrink-0 text-[11px]">{formatFullDate(message.createdAt, "uk")}</time></span><span className="mt-1 block break-words text-sm line-clamp-3">{chatSearchPreview(message.content).slice(0, 220) || message.attachments?.map(a => a.name).join(", ") || "Вкладення"}</span></button>{mode === "pins" && canPin && <Button variant="ghost" size="icon-sm" className="mr-1 shrink-0" aria-label="Відкріпити повідомлення" onClick={() => onUnpin(message)}><Pin className="size-4"/></Button>}</li>)}</ul>
          {mode === "search" && more && <Button variant="ghost" className="mt-2 w-full" disabled={busy} onClick={() => void loadMore()}>{busy && <Loader2 className="animate-spin"/>}Завантажити ще</Button>}
        </>}
      </div>
    </DialogContent>
  </Dialog>
}

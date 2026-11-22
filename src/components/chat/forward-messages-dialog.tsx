"use client"

import { useEffect, useState } from "react"
import { Bookmark, Loader2, Search, Users } from "lucide-react"
import { toast } from "sonner"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { UserAvatar } from "@/components/user-avatar"
import { forwardSelectedMessages, getSavedConversation, type ChatBatchResult } from "@/lib/actions/chat-tools"
import { searchPeople, startDirectConversation } from "@/lib/actions/social"
import { readDeviceDraft, removeDeviceDraftIfUnchanged, writeDeviceDraft } from "@/lib/device-drafts"
import { chatUuid } from "@/lib/chat-message-tools"
import { isMockMode } from "@/lib/env"
import type { Conversation } from "@/types"

type Person = { id: string; username: string; name: string; avatarUrl: string | null }
export function ForwardMessagesDialog({ ids, sourceId, ownerId, conversations, onClose, onComplete }: { ids: string[]; sourceId: string; ownerId: string; conversations: Conversation[]; onClose: () => void; onComplete: (result: ChatBatchResult) => void }) {
  const [query, setQuery] = useState("")
  const [people, setPeople] = useState<Person[]>([])
  const [pending, setPending] = useState<string | null>(null)
  const [error, setError] = useState("")
  const q = query.trim().toLowerCase()
  useEffect(() => {
    if (!ids.length || q.length < 2 || isMockMode) return
    let active = true
    const timer = setTimeout(() => { void searchPeople(q).then(result => { if (active) setPeople(result.ok ? result.data ?? [] : []) }).catch(() => { if (active) setPeople([]) }) }, 250)
    return () => { active = false; clearTimeout(timer) }
  }, [q, ids.length])
  const forward = async (key: string, recipient?: Person) => {
    if (pending) return
    setPending(key); setError("")
    try {
      let target = key
      if (key === "saved") { const result = await getSavedConversation(); if (!result.ok) throw new Error(result.error); target = result.data }
      if (recipient) { const result = await startDirectConversation(recipient.id, ownerId); if (!result.ok || !result.data) throw new Error(result.ok ? "Не вдалося відкрити розмову" : result.error); target = result.data }
      const requests: Record<string, string> = {}
      for (const id of ids) {
        const scope = `chat-forward:${sourceId}:${target}:${id}`
        const saved = readDeviceDraft(localStorage, ownerId, scope, (value): value is string => typeof value === "string" && chatUuid.test(value))
        requests[id] = saved?.value ?? crypto.randomUUID()
        if (!saved && !writeDeviceDraft(localStorage, ownerId, scope, requests[id], null)) throw new Error("Браузер не дозволив підготувати пересилання. Перевірте доступ до сховища")
      }
      const result = await forwardSelectedMessages(sourceId, ids, target, requests, ownerId)
      if (!result.ok) throw new Error(result.error)
      for (const id of result.data.completed) removeDeviceDraftIfUnchanged(localStorage, ownerId, `chat-forward:${sourceId}:${target}:${id}`, requests[id])
      onComplete(result.data)
      if (!result.data.failed.length) { setQuery(""); setPeople([]); onClose() }
      else setError(`${result.data.completed.length} надіслано. ${result.data.failed.length} не вдалося: ${result.data.failed[0].error}`)
    } catch (error) { const message = error instanceof Error ? error.message : "Не вдалося переслати повідомлення"; setError(message); toast.error(message) }
    finally { setPending(null) }
  }
  const shown = conversations.filter(c => !c.saved && (!q || (c.group?.title || c.user.name).toLowerCase().includes(q) || c.user.username.toLowerCase().includes(q)))
  return <Dialog open={ids.length > 0} onOpenChange={open => { if (!open && !pending) onClose() }}>
    <DialogContent aria-busy={Boolean(pending)} className="flex max-h-[85dvh] flex-col overflow-hidden rounded-2xl p-4 sm:max-w-md" showCloseButton={!pending}>
      <DialogHeader className="pr-6"><DialogTitle>Переслати повідомлення · {ids.length}</DialogTitle><DialogDescription>У вибрану розмову надійдуть окремі копії з вкладеннями.</DialogDescription></DialogHeader>
      <label className="flex h-10 shrink-0 items-center gap-2 rounded-lg border px-3"><Search className="size-4 text-muted-foreground"/><input aria-label="Кому переслати" placeholder="Розмова або ім’я користувача" disabled={Boolean(pending)} value={query} onChange={e => { setQuery(e.target.value); setPeople([]) }} className="min-w-0 flex-1 bg-transparent text-[16px] outline-none sm:text-sm"/></label>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="min-h-0 overflow-y-auto">
        <button type="button" disabled={Boolean(pending)} onClick={() => void forward("saved")} className="flex w-full items-center gap-3 rounded-xl p-3 text-left hover:bg-muted disabled:opacity-50"><span className="grid size-9 shrink-0 place-items-center rounded-full border">{pending === "saved" ? <Loader2 className="size-4 animate-spin"/> : <Bookmark className="size-4"/>}</span><span className="text-sm font-medium">Збережене</span></button>
        {shown.map(c => <button type="button" key={c.id} disabled={Boolean(pending)} onClick={() => void forward(c.id)} className="flex w-full items-center gap-3 rounded-xl p-3 text-left hover:bg-muted disabled:opacity-50">{c.group ? <span className="grid size-9 shrink-0 place-items-center rounded-full border"><Users className="size-4"/></span> : <UserAvatar user={c.user} size="md"/>}<span className="min-w-0 flex-1 truncate text-sm font-medium">{c.group?.title || c.user.name}</span>{pending === c.id && <Loader2 className="size-4 animate-spin"/>}</button>)}
        {q.length >= 2 && people.filter(person => person.id !== ownerId && !conversations.some(c => !c.group && c.user.id === person.id)).map(person => <button type="button" key={person.id} disabled={Boolean(pending)} onClick={() => void forward(person.id, person)} className="flex w-full items-center gap-3 rounded-xl p-3 text-left hover:bg-muted disabled:opacity-50"><span className="grid size-9 shrink-0 place-items-center rounded-full border">{pending === person.id ? <Loader2 className="size-4 animate-spin"/> : <Users className="size-4"/>}</span><span className="min-w-0"><span className="block truncate text-sm">{person.name}</span><span className="text-xs text-muted-foreground">@{person.username}</span></span></button>)}
        {!shown.length && q.length >= 2 && !people.length && <p className="p-4 text-center text-sm text-muted-foreground">Нічого не знайдено</p>}
      </div>
    </DialogContent>
  </Dialog>
}

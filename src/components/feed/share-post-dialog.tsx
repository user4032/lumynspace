"use client"

import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { Bookmark, Check, Loader2, Search, Send, X } from "lucide-react"
import { toast } from "sonner"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { UserAvatar } from "@/components/user-avatar"
import { useMe } from "@/lib/viewer-store"
import { postSharePeople, sharePostInChat, type SharePerson } from "@/lib/actions/post-sharing"
import { readDeviceDraft, writeDeviceDraft, removeDeviceDraftIfUnchanged } from "@/lib/device-drafts"
import { getSupabaseBrowserClient } from "@/lib/supabase/client"
import type { Post } from "@/types"

type Request = { id: string; comment: string }
const validRequest = (value: unknown): value is Request => !!value && typeof value === "object" && /^[a-f0-9-]{36}$/i.test((value as Request).id) && typeof (value as Request).comment === "string"
export function SharePostDialog({ post, onClose }: { post: Post; onClose: () => void }) {
  const me = useMe(), router = useRouter()
  const [owner, setOwner] = useState("")
  const [authReady, setAuthReady] = useState(false)
  const [query, setQuery] = useState(""), [comment, setComment] = useState("")
  const [people, setPeople] = useState<SharePerson[]>([]), [loading, setLoading] = useState(true)
  const [pending, setPending] = useState<string | null>(null), [error, setError] = useState("")
  const [selectedPeople, setSelectedPeople] = useState<SharePerson[]>([])
  const submitting = useRef(false)
  const activeOwner = useRef("")
  useEffect(() => {
    const client = getSupabaseBrowserClient()
    if (!client) { queueMicrotask(() => setAuthReady(true)); return }
    const subscription = client.auth.onAuthStateChange((_event, session) => { activeOwner.current = session?.user.id ?? ""; setOwner(activeOwner.current); setAuthReady(true) })
    return () => { activeOwner.current = ""; subscription.data.subscription.unsubscribe() }
  }, [])
  useEffect(() => {
    if (!owner) return
    let alive = true
    const timer = setTimeout(async () => {
      setLoading(true)
      try { const result = await postSharePeople(query, owner); if (alive) { setPeople(result.ok ? result.data ?? [] : []); if (!result.ok) setError(result.error) } }
      catch { if (alive) setError("Не вдалося завантажити друзів. Повторіть пошук") }
      finally { if (alive) setLoading(false) }
    }, 200)
    return () => { alive = false; clearTimeout(timer) }
  }, [query, owner])
  const sendTo = async (recipients: string[]) => {
    if (!owner || owner !== me.id || submitting.current || !recipients.length) return
    submitting.current = true; setPending("sending"); setError("")
    const outcomes = await Promise.all(recipients.map(async recipient => {
      const scope = `post-share:${post.id}:${recipient}`
      try {
        const previous = readDeviceDraft(localStorage, owner, scope, validRequest)
        const request = previous?.value.comment === comment ? previous.value : { id: crypto.randomUUID(), comment }
        if (!writeDeviceDraft(localStorage, owner, scope, request, null)) throw new Error("Браузер не дозволив підготувати повідомлення")
        const result = await sharePostInChat(post.id, recipient, comment, request.id, owner)
        if (activeOwner.current !== owner) return { recipient, ok: false as const, error: "Акаунт змінився" }
        if (!result.ok || !result.data) throw new Error(result.ok ? "Не вдалося підтвердити надсилання" : result.error)
        removeDeviceDraftIfUnchanged(localStorage, owner, scope, request)
        return { recipient, ok: true as const, conversationId: result.data.conversationId }
      } catch (reason) {
        return { recipient, ok: false as const, error: reason instanceof Error ? reason.message : "Не вдалося надіслати" }
      }
    }))
    try {
      if (activeOwner.current !== owner) return
      const sent = outcomes.filter(outcome => outcome.ok)
      const failed = outcomes.filter((outcome): outcome is Extract<typeof outcome, { ok: false }> => !outcome.ok)
      if (!failed.length) {
        const first = sent[0]
        toast.success(recipients.length === 1 ? "Допис надіслано" : `Допис надіслано ${sent.length} друзям`, {
          action: first ? { label: "Відкрити чат", onClick: () => router.push(`/messages/${first.conversationId}`) } : undefined,
        })
        onClose()
        return
      }
      setSelectedPeople(current => current.filter(person => failed.some(outcome => outcome.recipient === person.id)))
      if (sent.length) toast.success(`Надіслано: ${sent.length}. Не вдалося: ${failed.length}.`)
      setError(failed[0].error)
    } finally { submitting.current = false; setPending(null) }
  }
  const togglePerson = (person: SharePerson) => setSelectedPeople(current =>
    current.some(selected => selected.id === person.id)
      ? current.filter(selected => selected.id !== person.id)
      : [...current, person]
  )
  const ready = !!owner && owner === me.id && !pending
  return <Dialog open onOpenChange={open => { if (!open && !pending) onClose() }}><DialogContent className="flex max-h-[85dvh] flex-col sm:max-w-md" showCloseButton={!pending} onClick={event => event.stopPropagation()}>
    <DialogHeader><DialogTitle>Надіслати допис</DialogTitle><DialogDescription>Виберіть одного або кількох друзів. Доступ до допису залежатиме від його аудиторії.</DialogDescription></DialogHeader>
    <label className="flex min-h-11 shrink-0 items-center gap-2 rounded-xl bg-muted/50 px-3"><Search className="size-4 opacity-60" /><input aria-label="Знайти друга" placeholder="Ім’я або нік" value={query} disabled={!ready} onChange={event => { setQuery(event.target.value); setPeople([]); setLoading(true); setError("") }} className="min-w-0 flex-1 bg-transparent text-base outline-none sm:text-sm" /></label>
    <textarea aria-label="Коментар до допису" placeholder="Додати повідомлення…" maxLength={1000} rows={2} disabled={!ready} value={comment} onChange={event => setComment(event.target.value)} className="shrink-0 resize-none rounded-xl bg-muted/30 p-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm" />
    {selectedPeople.length > 0 && <div className="flex shrink-0 flex-wrap gap-1.5" aria-label={`Обрано друзів: ${selectedPeople.length}`}>
      {selectedPeople.map(person => <span key={person.id} className="inline-flex max-w-full items-center gap-1 rounded-full bg-muted px-2 py-1 text-xs">
        <span className="max-w-32 truncate">{person.name}</span>
        <button type="button" aria-label={`Прибрати ${person.name}`} disabled={!ready} onClick={() => togglePerson(person)} className="rounded-full p-0.5 hover:bg-background"><X className="size-3" /></button>
      </span>)}
    </div>}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    <div className="min-h-0 overflow-y-auto">
      <Button variant="ghost" className="mb-1 h-12 w-full justify-start gap-3" disabled={!ready} onClick={() => void sendTo(["saved"])}><Bookmark className="size-5" />Збережене{pending === "sending" && <Loader2 className="ml-auto size-4 animate-spin" />}</Button>
      {authReady && !owner && <Button asChild className="my-2 w-full"><Link href="/login">Увійти, щоб надіслати</Link></Button>}
      {owner && owner !== me.id && <p className="p-3 text-sm text-muted-foreground">Акаунт змінився. Оновіть сторінку.</p>}
      {loading && owner === me.id && <p role="status" className="p-3 text-sm text-muted-foreground">Шукаємо друзів…</p>}
      {!loading && !people.length && <p className="p-3 text-sm text-muted-foreground">{query ? "Нічого не знайдено" : "Знайдіть друга за ім’ям або ніком"}</p>}
      {owner === me.id && people.map(person => {
        const selected = selectedPeople.some(item => item.id === person.id)
        return <button key={person.id} type="button" aria-pressed={selected} disabled={!ready} onClick={() => togglePerson(person)} className="flex min-h-14 w-full items-center gap-3 rounded-xl p-2 text-left hover:bg-muted disabled:opacity-60"><UserAvatar user={person} size="md" /><span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{person.name}</span><span className="block truncate text-xs text-muted-foreground">@{person.username}</span></span><span aria-hidden className={selected ? "grid size-5 place-items-center rounded-md bg-foreground text-background" : "size-5 rounded-md border border-muted-foreground"}>{selected && <Check className="size-4" />}</span></button>
      })}
    </div>
    <Button className="w-full shrink-0" disabled={!ready || !selectedPeople.length} onClick={() => void sendTo(selectedPeople.map(person => person.id))}>
      <Send className="size-4" />Надіслати обраним{selectedPeople.length > 0 ? ` (${selectedPeople.length})` : ""}
      {pending === "sending" && <Loader2 className="size-4 animate-spin" />}
    </Button>
  </DialogContent></Dialog>
}

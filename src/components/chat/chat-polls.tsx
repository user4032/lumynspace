"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { BarChart3, Check, Plus, X } from "lucide-react"
import { toast } from "sonner"
import { getSupabaseBrowserClient } from "@/lib/supabase/client"
import { useRealtime } from "@/hooks/useRealtime"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"

type Poll = { message_id: string; question: string; creator_id: string; anonymous: boolean; allow_change: boolean; multiple: boolean; closes_at: string | null; closed: boolean; total: number; mine: number[]; options: { text: string; index: number; count: number; voters: { id: string; name: string; username: string }[] }[] }
const errorText = (error: { message: string }) => /poll_closed/.test(error.message) ? "Опитування завершене" : /vote_locked/.test(error.message) ? "Автор вимкнув зміну голосу" : /forbidden/.test(error.message) ? "Опитування недоступне" : "Не вдалося зберегти. Перевірте з’єднання та повторіть"
async function rpc<T>(name: string, args: Record<string, unknown>): Promise<T> {
  const client = getSupabaseBrowserClient()
  if (!client) throw new Error("Опитування доступні після входу")
  const result = await client.rpc(name as never, args as never)
  if (result.error) throw new Error(errorText(result.error))
  return result.data as T
}

export function useChatPolls(conversationId: string, ids: string[], enabled: boolean) {
  const [polls, setPolls] = useState<Set<string>>(new Set())
  const [revision, setRevision] = useState(0)
  const key = ids.filter(id => !id.startsWith("local-")).slice(-200).join(",")
  useEffect(() => {
    const client = getSupabaseBrowserClient()
    if (!client || !enabled || !key) return
    let active = true
    void client.from("chat_polls" as never).select("message_id").eq("conversation_id", conversationId).in("message_id", key.split(",")).then(result => { if (active && !result.error) setPolls(new Set((result.data as { message_id: string }[]).map(row => row.message_id))) })
    return () => { active = false }
  }, [conversationId, key, enabled, revision])
  useRealtime<{ message_id: string }>({ table: "chat_polls", filter: `conversation_id=eq.${conversationId}`, enabled, onInsert: () => setRevision(value => value + 1), onUpdate: () => setRevision(value => value + 1), onDelete: () => setRevision(value => value + 1) })
  return { polls, revision, refresh: () => setRevision(value => value + 1) }
}

export function ChatPoll({ id, meId, revision }: { id: string; meId: string; revision: number }) {
  const [poll, setPoll] = useState<Poll | null>(null)
  const [choices, setChoices] = useState<number[]>([])
  const [busy, setBusy] = useState(false)
  const [results, setResults] = useState(false)
  const [error, setError] = useState("")
  const [reload, setReload] = useState(0)
  const request = useRef(0)
  const busyRef = useRef(false)
  const choiceDirty = useRef(false)
  useEffect(() => {
    if (busyRef.current) return
    let active = true
    const current = ++request.current
    void rpc<Poll>("read_chat_poll", { p_id: id }).then(value => { if (active && current === request.current) { setPoll(value); if (!choiceDirty.current || value.closed) setChoices(value.mine); setError("") } }).catch(() => { if (active && current === request.current) setError("Не вдалося завантажити опитування") })
    return () => { active = false }
  }, [id, revision, reload])
  useEffect(() => {
    if (!poll?.closes_at || poll.closed) return
    const delay = Math.max(100, Math.min(2147483647, Date.parse(poll.closes_at) - Date.now() + 100))
    const timer = setTimeout(() => setReload(value => value + 1), delay)
    return () => clearTimeout(timer)
  }, [poll?.closes_at, poll?.closed, reload])
  const change = async (close = false) => {
    if (busyRef.current) return
    busyRef.current = true; setBusy(true); request.current++
    try { const value = await rpc<Poll>(close ? "close_chat_poll" : "vote_chat_poll", close ? { p_id: id } : { p_id: id, p_choices: choices }); choiceDirty.current = false; setPoll(value); setChoices(value.mine); setError("") }
    catch (cause) { toast.error(cause instanceof Error ? cause.message : "Не вдалося зберегти голос"); setReload(value => value + 1) }
    finally { busyRef.current = false; setBusy(false) }
  }
  if (!poll) return <div className="min-w-56 p-2 text-sm text-muted-foreground">{error || "Завантаження опитування…"}{error && <button type="button" onClick={() => setReload(value => value + 1)} className="ml-2 underline">Повторити</button>}</div>
  const locked = poll.closed || !poll.allow_change && poll.mine.length > 0
  return <section className="w-72 max-w-full space-y-3 p-1 text-foreground" aria-label="Опитування">
    <div className="flex items-center gap-2 text-xs text-muted-foreground"><BarChart3 className="size-4"/>{poll.anonymous ? "Анонімне" : "Відкрите"} · {poll.closed ? "Завершене" : poll.multiple ? "Кілька відповідей" : "Одна відповідь"}</div>
    <h3 className="text-sm font-medium [overflow-wrap:anywhere]">{poll.question}</h3>
    <div className="space-y-1.5">{poll.options.map(option => <button key={option.index} type="button" disabled={locked || busy} aria-pressed={choices.includes(option.index)} onClick={() => { choiceDirty.current = true; setChoices(values => poll.multiple ? values.includes(option.index) ? values.filter(value => value !== option.index) : [...values, option.index] : [option.index]) }} className="relative flex w-full items-center gap-2 overflow-hidden rounded-lg bg-foreground/5 px-3 py-2.5 text-left text-sm disabled:cursor-default">
      <span aria-hidden="true" className="absolute inset-y-0 left-0 bg-foreground/10 transition-[width] duration-200 motion-reduce:transition-none" style={{ width: `${poll.total ? option.count / poll.total * 100 : 0}%` }}/>
      <span className={`relative grid size-4 shrink-0 place-items-center border ${poll.multiple ? "rounded" : "rounded-full"} ${choices.includes(option.index) ? "border-foreground bg-foreground text-background" : "border-foreground/25"}`}>{choices.includes(option.index) && <Check className="size-3"/>}</span><span className="relative min-w-0 flex-1 [overflow-wrap:anywhere]">{option.text}</span><span className="relative text-xs tabular-nums text-muted-foreground">{option.count}</span>
    </button>)}</div>
    {!locked && <Button type="button" size="sm" className="w-full" disabled={busy || !choices.length && !poll.mine.length || choices.slice().sort().join() === poll.mine.slice().sort().join()} onClick={() => void change()}>{busy ? "Збереження…" : "Підтвердити голос"}</Button>}
    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground"><span>Учасників: {poll.total}</span><button type="button" className="hover:underline" onClick={() => setResults(true)}>Результати</button></div>
    {!poll.closed && <p className="text-xs text-muted-foreground">{poll.allow_change ? "Голос можна змінити" : "Після підтвердження голос незмінний"}{poll.closes_at && ` · До ${new Date(poll.closes_at).toLocaleString("uk-UA")}`}</p>}
    {poll.creator_id === meId && !poll.closed && <button type="button" disabled={busy} onClick={() => void change(true)} className="text-xs text-muted-foreground hover:text-foreground">Завершити опитування</button>}
    <Dialog open={results} onOpenChange={setResults}><DialogContent className="max-h-[80dvh] overflow-y-auto"><DialogHeader><DialogTitle>{poll.question}</DialogTitle><DialogDescription>{poll.anonymous ? "Голоси анонімні. Імена учасників не розкриваються." : "Відкрите голосування — видно, хто обрав кожен варіант."}</DialogDescription></DialogHeader>{poll.options.map(option => <div key={option.index} className="space-y-2 py-2"><p className="text-sm font-medium [overflow-wrap:anywhere]">{option.text} · {option.count}</p>{!poll.anonymous && option.voters.map(voter => <Link key={voter.id} href={`/${voter.username}`} className="block text-sm text-muted-foreground hover:underline">{voter.name} <span className="text-xs">@{voter.username}</span></Link>)}</div>)}</DialogContent></Dialog>
  </section>
}

export function CreateChatPoll({ open, onClose, conversationId, onCreated }: { open: boolean; onClose: () => void; conversationId: string; onCreated: () => void }) {
  const [question, setQuestion] = useState("")
  const [options, setOptions] = useState(["", ""])
  const [anonymous, setAnonymous] = useState(true)
  const [allowChange, setAllowChange] = useState(true)
  const [multiple, setMultiple] = useState(false)
  const [deadline, setDeadline] = useState("")
  const [busy, setBusy] = useState(false)
  const nonce = useRef<string | null>(null)
  const lock = useRef(false)
  const submit = async () => {
    if (lock.current) return
    if (!question.trim() || options.some(value => !value.trim()) || new Set(options.map(value => value.trim().toLocaleLowerCase())).size !== options.length) { toast.error("Додайте запитання та щонайменше дві різні відповіді"); return }
    const closesAt = deadline ? new Date(deadline) : null
    if (closesAt && (!Number.isFinite(closesAt.getTime()) || closesAt.getTime() <= Date.now() || closesAt.getTime() > Date.now() + 90 * 86400000)) { toast.error("Оберіть майбутній час у межах 90 днів"); return }
    lock.current = true; setBusy(true); nonce.current ??= crypto.randomUUID()
    try { await rpc("create_chat_poll", { p_id: nonce.current, p_conversation: conversationId, p_question: question.trim(), p_options: options.map(value => value.trim()), p_anonymous: anonymous, p_allow_change: allowChange, p_multiple: multiple, p_closes_at: closesAt?.toISOString() ?? null }); onCreated(); onClose() }
    catch (cause) { toast.error(cause instanceof Error ? cause.message : "Не вдалося створити опитування") }
    finally { lock.current = false; setBusy(false) }
  }
  return <Dialog open={open} onOpenChange={value => { if (!value && !busy) onClose() }}><DialogContent className="max-h-[85dvh] overflow-y-auto"><DialogHeader><DialogTitle>Нове опитування</DialogTitle><DialogDescription>Виберіть правила перед надсиланням. Після публікації вони залишаться незмінними.</DialogDescription></DialogHeader><fieldset disabled={busy} className="space-y-4">
    <label className="block space-y-1.5 text-sm"><span>Запитання</span><input className="w-full rounded-lg border bg-background px-3 py-2" maxLength={300} value={question} onChange={event => setQuestion(event.target.value)}/></label>
    <div className="space-y-2">{options.map((value, index) => <div key={index} className="flex gap-1"><input aria-label={`Варіант ${index + 1}`} placeholder={`Варіант ${index + 1}`} maxLength={150} value={value} onChange={event => setOptions(values => values.map((text, n) => n === index ? event.target.value : text))} className="min-w-0 flex-1 rounded-lg border bg-background px-3 py-2 text-sm"/>{options.length > 2 && <Button type="button" variant="ghost" size="icon-sm" aria-label={`Прибрати варіант ${index + 1}`} onClick={() => setOptions(values => values.filter((_, n) => n !== index))}><X/></Button>}</div>)}{options.length < 10 && <Button type="button" size="sm" variant="ghost" onClick={() => setOptions(values => [...values, ""])}><Plus/>Додати варіант</Button>}</div>
    {([{ label: "Анонімне голосування", value: anonymous, set: setAnonymous }, { label: "Дозволити зміну голосу", value: allowChange, set: setAllowChange }, { label: "Кілька відповідей", value: multiple, set: setMultiple }]).map(option => <label key={option.label} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={option.value} onChange={event => option.set(event.target.checked)} className="size-4 accent-foreground"/>{option.label}</label>)}
    <label className="block space-y-1.5 text-sm"><span>Завершити автоматично (необов’язково)</span><input type="datetime-local" value={deadline} onChange={event => setDeadline(event.target.value)} className="block w-full rounded-lg border bg-background px-3 py-2"/></label>
    </fieldset><DialogFooter><Button type="button" disabled={busy} onClick={() => void submit()}>{busy ? "Створення…" : "Надіслати опитування"}</Button></DialogFooter></DialogContent></Dialog>
}

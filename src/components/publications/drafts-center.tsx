"use client"

import Link from "next/link"
import { useEffect, useState, useSyncExternalStore, useTransition } from "react"
import { useRouter } from "next/navigation"
import { CalendarClock, FilePenLine, Plus, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { confirm } from "@/components/ui/confirm-dialog"
import { ScheduleDialog } from "./schedule-dialog"
import { changePublicationDraft, savePublicationDraft, publishPublicationDraft } from "@/lib/actions/publication-drafts"
import { publicationError, type PublicationDraft } from "@/lib/publication-drafts"
import { DRAFTS_PATH, publicationDeviceDrafts, type PublicationDeviceDraft } from "@/lib/publication-device-drafts"
import { DEVICE_DRAFTS_CHANGED, removeDeviceDraftIfUnchanged } from "@/lib/device-drafts"
import { getSupabaseBrowserClient } from "@/lib/supabase/client"

function subscribe(callback: () => void) {
  window.addEventListener("storage", callback); window.addEventListener(DEVICE_DRAFTS_CHANGED, callback)
  return () => { window.removeEventListener("storage", callback); window.removeEventListener(DEVICE_DRAFTS_CHANGED, callback) }
}
const empty = () => "[]"
function LocalDrafts({ owner }: { owner: string }) {
  const snapshot = useSyncExternalStore(subscribe, () => {
    try { return JSON.stringify(publicationDeviceDrafts(localStorage, owner)) } catch { return "[]" }
  }, empty)
  const rows: PublicationDeviceDraft[] = JSON.parse(snapshot)
  return <section className="space-y-3"><div><h2 className="font-semibold">На цьому пристрої</h2><p className="mt-1 text-xs text-muted-foreground">Автозбереження за останні 30 днів. Ці чернетки доступні лише в цьому браузері.</p></div>
    {!rows.length && <p className="py-4 text-sm text-muted-foreground">Локальних чернеток поки немає.</p>}
    {rows.map(row => <article key={row.scope} className="flex items-center gap-3 rounded-xl bg-muted/35 p-4">
      <Link href={row.href} className="min-w-0 flex-1 space-y-1"><p className="text-xs text-muted-foreground">{row.kind}</p><p className="line-clamp-2 whitespace-pre-wrap text-sm">{row.title}</p><p className="text-xs text-muted-foreground">{new Date(row.draft.savedAt).toLocaleString("uk-UA")}</p></Link>
      <Button size="icon-sm" variant="ghost" aria-label="Видалити локальну чернетку" onClick={async () => {
        if (!await confirm({ title: "Видалити чернетку?", description: "Відновити її буде неможливо.", confirmText: "Видалити", destructive: true })) return
        try { if (!removeDeviceDraftIfUnchanged(localStorage, owner, row.scope, row.draft.value)) toast.error("Чернетку вже змінено. Перевірте її ще раз") } catch { toast.error("Сховище браузера недоступне") }
      }}><Trash2 className="size-4" /></Button>
    </article>)}
  </section>
}

function DraftCard({ row }: { row: PublicationDraft }) {
  const [pending, start] = useTransition(), [schedule, setSchedule] = useState(false)
  const router = useRouter()
  const time = row.publish_at ? new Date(row.publish_at).toLocaleString("uk-UA", { timeZone: row.timezone, dateStyle: "medium", timeStyle: "short" }) : null
  const title = row.value.text || (row.value.image ? "Допис із медіа" : row.value.code ? "Допис із кодом" : "Опитування")
  const change = (action: "cancel" | "delete") => start(async () => {
    if (action === "delete" && !await confirm({ title: "Видалити чернетку?", description: "Допис не буде опубліковано. Відновити чернетку неможливо.", confirmText: "Видалити", destructive: true })) return
    try {
      const result = await changePublicationDraft(row.id, row.revision, action, row.author_id)
      if (!result.ok) toast.error(result.error)
      else { toast.success(action === "cancel" ? "Планування скасовано, чернетку збережено" : "Чернетку видалено"); router.refresh() }
    } catch { toast.error("Не вдалося виконати дію. Спробуйте ще раз") }
  })
  return <article className="space-y-4 rounded-xl bg-muted/35 p-4">
    <div className="flex items-start justify-between gap-3"><Link href={`${DRAFTS_PATH}/${row.id}`} className="min-w-0 flex-1"><p className="line-clamp-3 whitespace-pre-wrap text-sm">{title}</p><p className="mt-2 text-xs text-muted-foreground">{row.value.image && "Медіа · "}{row.value.code && "Код · "}{row.value.poll && "Опитування · "}{row.value.mode === "glow" ? "Сяйво" : "Постійний допис"}</p></Link>{row.status === "scheduled" ? <CalendarClock className="size-4 shrink-0 text-muted-foreground" /> : <FilePenLine className="size-4 shrink-0 text-muted-foreground" />}</div>
    {time && <p className="text-xs text-muted-foreground">{row.status === "scheduled" ? "Заплановано на " : "Час публікації: "}{time} · {row.timezone}</p>}
    {row.status === "failed" && <p role="status" className="text-sm text-destructive">{publicationError(row.error_code)}</p>}
    <div className="flex flex-wrap gap-2">
      {row.status === "published" ? row.post_id ? <Button size="sm" variant="outline" asChild><Link href={`/post/${row.post_id}`}>Переглянути допис</Link></Button> : <p className="text-sm text-muted-foreground">Допис видалено</p> : <>
        <Button size="sm" variant="outline" asChild><Link href={`${DRAFTS_PATH}/${row.id}`}>Редагувати</Link></Button>
        <Button size="sm" variant="ghost" disabled={pending} onClick={() => setSchedule(true)}>{row.status === "scheduled" ? "Змінити час" : "Запланувати"}</Button>
        <Button size="sm" variant="ghost" disabled={pending} onClick={() => start(async () => {
          if (!await confirm({ title: "Опублікувати зараз?", description: "Допис одразу з’явиться для вибраної аудиторії.", confirmText: "Опублікувати" })) return
          try { const result = await publishPublicationDraft(row.id, row.revision, row.value, row.author_id); if (!result.ok) toast.error(result.error); else { toast.success("Допис опубліковано"); router.refresh() } } catch { toast.error("Не вдалося підтвердити публікацію") }
        })}>Опублікувати зараз</Button>
        {(row.status === "scheduled" || row.status === "failed") && <Button size="sm" variant="ghost" disabled={pending} onClick={() => change("cancel")}>Скасувати планування</Button>}
        <Button size="icon-sm" variant="ghost" className="ml-auto" disabled={pending} aria-label="Видалити чернетку" onClick={() => change("delete")}><Trash2 className="size-4" /></Button>
      </>}
    </div>
    {schedule && <ScheduleDialog open onOpenChange={setSchedule} initial={row.publish_at} pending={pending} onSchedule={(iso, timezone) => new Promise(resolve => start(async () => {
      try { const result = await savePublicationDraft(row.id, row.revision, row.value, iso, timezone, row.author_id); if (!result.ok) { toast.error(result.error); resolve(false) } else { toast.success("Допис заплановано"); router.refresh(); resolve(true) } } catch { toast.error("Не вдалося зберегти час"); resolve(false) }
    }))} />}
  </article>
}

export function DraftsCenter({ owner, rows, tab, next, error }: { owner: string; rows: PublicationDraft[]; tab: string; next: string | null; error: boolean }) {
  const router = useRouter(), [active, setActive] = useState(true)
  useEffect(() => {
    const subscription = getSupabaseBrowserClient()?.auth.onAuthStateChange((event, session) => { if (event === "SIGNED_OUT" || session?.user.id && session.user.id !== owner) setActive(false) })
    return () => subscription?.data.subscription.unsubscribe()
  }, [owner])
  useEffect(() => {
    if (tab !== "scheduled") return
    const refresh = () => { if (document.visibilityState === "visible") router.refresh() }
    const timer = setInterval(refresh, 30000)
    document.addEventListener("visibilitychange", refresh)
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", refresh) }
  }, [tab, router])
  if (!active) return <p className="p-5">Акаунт змінився. Оновіть сторінку.</p>
  return <div className="mx-auto max-w-3xl space-y-7 p-4 sm:p-6">
    <header className="flex flex-wrap items-start justify-between gap-3"><div><h1 className="text-2xl font-semibold">Чернетки й публікації</h1><p className="mt-2 max-w-md text-sm text-muted-foreground">Продовжуйте писати у своєму темпі. Збережені на сервері дописи доступні на всіх ваших пристроях.</p></div><Button onClick={() => router.push(`${DRAFTS_PATH}/local?scope=${encodeURIComponent(`post:new:${crypto.randomUUID()}`)}`)}><Plus className="size-4" />Новий допис</Button></header>
    <nav aria-label="Статус публікацій" className="flex flex-wrap gap-2">{[["drafts", "Чернетки"], ["scheduled", "Заплановані"], ["published", "Опубліковані"]].map(([key, label]) => <Button key={key} asChild variant={tab === key ? "default" : "ghost"} size="sm"><Link href={`${DRAFTS_PATH}?view=${key}`} aria-current={tab === key ? "page" : undefined}>{label}</Link></Button>)}</nav>
    <section className="space-y-3"><h2 className="font-semibold">{tab === "drafts" ? "Збережено в Lumyn" : tab === "scheduled" ? "Заплановані дописи" : "Опубліковано з чернеток"}</h2>
      {error ? <p role="alert" className="text-sm text-destructive">Не вдалося завантажити публікації. <button className="underline" onClick={() => router.refresh()}>Спробувати ще раз</button></p> : !rows.length ? <p className="py-4 text-sm text-muted-foreground">{tab === "scheduled" ? "Запланованих дописів поки немає. Час можна вибрати у формі створення допису." : tab === "published" ? "Тут будуть дописи, опубліковані з чернеток." : "Щоб продовжити на іншому пристрої, натисніть «Зберегти чернетку» у формі допису."}</p> : rows.map(row => <DraftCard key={`${row.id}:${row.revision}`} row={row} />)}
      {next && <Button asChild variant="outline"><Link href={`${DRAFTS_PATH}?view=${tab}&before=${encodeURIComponent(next)}`}>Показати старіші</Link></Button>}
    </section>
    {tab === "drafts" && <LocalDrafts owner={owner} />}
  </div>
}

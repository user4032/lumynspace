import Link from "next/link"
import { ArrowUpRight, Inbox, Paperclip } from "lucide-react"
import { requireAdmin } from "@/lib/admin"
import { supportStatuses, supportDate, supportFiles, type SupportStatus } from "@/lib/support-inbox"

const PAGE_SIZE = 20
export default async function SupportInbox({ searchParams }: PageProps<"/admin/support">) {
  const { supabase } = await requireAdmin()
  const params = await searchParams
  const rawPage = Number(params.page)
  const page = Number.isSafeInteger(rawPage) && rawPage > 0 ? Math.min(rawPage, 10000) : 1
  const status = typeof params.status === "string" && Object.hasOwn(supportStatuses, params.status) ? params.status as SupportStatus : "all"
  let query = supabase.from("support_tickets").select("id,subject,email,name,status,created_at,attachments", { count: "exact" }).eq("ready", true)
  if (status !== "all") query = query.eq("status", status)
  const { data, count, error } = await query.order("created_at", { ascending: false }).order("id", { ascending: false }).range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1)
  return <>
    <div className="flex items-start gap-3"><span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-muted"><Inbox className="size-5" /></span><div><h1 className="text-2xl font-semibold tracking-tight">Підтримка Lumyn</h1><p className="mt-2 text-sm leading-6 text-muted-foreground">Звернення, вкладення та відповіді користувачам в одному місці.</p></div></div>
    <p className="mt-4 text-xs leading-5 text-muted-foreground">Тут з’являються нові звернення з форми підтримки. Старі листи та відповіді з Gmail не імпортуються.</p>
    <nav aria-label="Стан звернень" className="mt-6 mb-4 flex flex-wrap gap-2">{([['all', 'Усі'], ...Object.entries(supportStatuses)]).map(([value, label]) => <Link key={value} href={`/admin/support?status=${value}`} aria-current={status === value ? "page" : undefined} className={`rounded-full px-3.5 py-2 text-sm transition-colors ${status === value ? "bg-foreground text-background" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}>{label}</Link>)}</nav>
    {error ? <p role="alert" className="rounded-2xl border p-5 text-sm text-destructive">Не вдалося завантажити звернення. Перевірте підключення й міграцію підтримки.</p> : data?.length ? <div className="space-y-3">{data.map(ticket => <Link key={ticket.id} href={`/admin/support/${ticket.id}`} className="group flex items-center gap-4 rounded-2xl border p-5 transition-colors hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring">
      <div className="min-w-0 flex-1"><div className="mb-2 flex flex-wrap gap-2 text-xs"><span className={ticket.status === "open" ? "text-brand" : "text-muted-foreground"}>{supportStatuses[ticket.status]}</span><span className="text-muted-foreground">#{ticket.id.slice(0, 8).toUpperCase()}</span></div><h2 className="font-semibold wrap-anywhere">{ticket.subject}</h2><p className="mt-2 text-xs text-muted-foreground wrap-anywhere">{ticket.name || ticket.email} · {supportDate(ticket.created_at)}</p>{supportFiles(ticket.attachments).length > 0 && <span className="mt-2 inline-flex items-center gap-1 text-xs text-muted-foreground"><Paperclip className="size-3" />{supportFiles(ticket.attachments).length} вклад.</span>}</div><ArrowUpRight className="size-4 shrink-0 text-muted-foreground transition-transform motion-safe:group-hover:translate-x-0.5 motion-safe:group-hover:-translate-y-0.5" />
    </Link>)}</div> : <div className="rounded-2xl border border-dashed px-5 py-14 text-center"><Inbox className="mx-auto mb-3 size-8 text-muted-foreground" /><h2 className="font-medium">Звернень поки немає</h2><p className="mt-2 text-sm text-muted-foreground">Нові запити з форми «Написати в підтримку» з’являться тут.</p></div>}
    {!error && (page > 1 || (count ?? 0) > PAGE_SIZE) && <nav aria-label="Сторінки звернень" className="mt-6 flex justify-between gap-3 text-sm">{page > 1 ? <Link href={`/admin/support?status=${status}&page=${page - 1}`}>← Назад</Link> : <span />}<span className="text-muted-foreground">Сторінка {page}</span>{(count ?? 0) > page * PAGE_SIZE ? <Link href={`/admin/support?status=${status}&page=${page + 1}`}>Далі →</Link> : <span />}</nav>}
  </>
}

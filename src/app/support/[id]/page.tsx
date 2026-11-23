import Link from "next/link"
import { Suspense } from "react"
import { ArrowLeft, CheckCircle2, LifeBuoy, MessageCircle, ShieldCheck } from "lucide-react"
import { LegalShell } from "@/components/legal-shell"
import { SupportChat } from "@/components/support-chat"
import { Button } from "@/components/ui/button"
import { pageMeta } from "@/lib/seo"
import { getSupabaseAdminClient } from "@/lib/supabase/admin"
import { getSupportAccessKey, verifySupportToken } from "@/lib/support-access"
import { supportDate, supportStatuses, SUPPORT_ID } from "@/lib/support-inbox"

export const metadata = pageMeta("Звернення підтримки", "Переписка з підтримкою Lumyn у безпечному чаті без входу в акаунт.", "/support")

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ t?: string | string[] }> }

function AccessDenied() {
  return <div className="rounded-3xl border border-dashed px-5 py-14 text-center"><ShieldCheck className="mx-auto mb-3 size-8 text-muted-foreground" /><h1 className="text-lg font-medium">Посилання не дійсне</h1><p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">Відкрийте звернення за посиланням із листа підтримки або перегляньте список своїх звернень у цьому браузері.</p><div className="mt-5 flex flex-wrap justify-center gap-3"><Button asChild variant="outline" className="rounded-full"><Link href="/support">Мої звернення</Link></Button><Button asChild className="rounded-full"><Link href="/contact#support">Нове звернення</Link></Button></div></div>
}

export default function SupportThreadPage(props: Props) {
  return <LegalShell>
    <div className="mx-auto max-w-3xl px-5 py-12 sm:py-16">
      <Suspense fallback={<p className="text-sm text-muted-foreground" aria-busy="true">Завантажуємо переписку…</p>}><Thread {...props} /></Suspense>
    </div>
  </LegalShell>
}

async function Thread({ params, searchParams }: Props) {
  const { id } = await params
  const { t } = await searchParams
  const token = typeof t === "string" ? t : ""
  if (!SUPPORT_ID.test(id) || !token) return <AccessDenied />
  const admin = getSupabaseAdminClient()
  if (!admin) return <p role="alert" className="rounded-2xl border p-5 text-sm text-destructive">Чат підтримки тимчасово недоступний. Спробуйте пізніше.</p>
  const { data: ticket, error } = await admin.from("support_tickets").select("id,subject,message,email,status,created_at,last_reply_at").eq("id", id).eq("ready", true).maybeSingle()
  let authorized = false
  try { authorized = Boolean(ticket && verifySupportToken(token, id, ticket.email, getSupportAccessKey())) } catch { authorized = false }
  if (error || !ticket || !authorized) return <AccessDenied />
  const { data: replies } = await admin.from("support_replies").select("id,message,admin_id,provider_id,sent_at,created_at").eq("ticket_id", id).eq("state", "sent").order("created_at")
  const reference = id.slice(0, 8).toUpperCase(), closed = ticket.status === "closed"
  return <>
    <Link href="/support" className="mb-6 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Мої звернення</Link>
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0 flex-1"><p className="mb-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground"><span className="text-brand">#{reference}</span><span>·</span><span>{supportStatuses[ticket.status]}</span><span>·</span><span>Без входу в акаунт</span></p><h1 className="text-2xl font-semibold tracking-tight wrap-anywhere sm:text-3xl">{ticket.subject}</h1><p className="mt-2 text-xs text-muted-foreground">Відкрито {supportDate(ticket.created_at)}{ticket.last_reply_at ? ` · останнє оновлення ${supportDate(ticket.last_reply_at)}` : ""}</p></div>
      <Button asChild variant="outline" className="rounded-full"><Link href="/contact#support"><LifeBuoy className="size-4" /> Нове звернення</Link></Button>
    </div>
    <section aria-label="Переписка з підтримкою" className="mt-8 overflow-hidden rounded-3xl border bg-card shadow-sm">
      <div className="flex items-center gap-3 border-b bg-muted/30 px-5 py-4"><span className="grid size-9 shrink-0 place-items-center rounded-2xl bg-brand/10 text-brand"><MessageCircle className="size-4" /></span><div className="min-w-0 flex-1"><p className="text-sm font-medium">Чат підтримки · #{reference}</p><p className="text-xs text-muted-foreground">Вся переписка з цим зверненням в одному місці</p></div><ShieldCheck className="size-4 shrink-0 text-muted-foreground" aria-label="Приватне звернення" /></div>
      <div className="space-y-5 px-5 py-6">
        <div className="ml-auto max-w-[85%] rounded-2xl rounded-br-md border border-brand/20 bg-brand/10 px-4 py-3"><p className="mb-1 flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground"><CheckCircle2 className="size-3" /> Ви · початкове звернення</p><p className="text-sm leading-relaxed whitespace-pre-wrap wrap-anywhere">{ticket.message}</p></div>
        {replies?.map(reply => {
          const fromTeam = Boolean(reply.admin_id)
          return <article key={reply.id} className={`max-w-[85%] rounded-2xl px-4 py-3 ${fromTeam ? "rounded-bl-md border bg-muted/40" : "ml-auto rounded-br-md border border-brand/20 bg-brand/10"}`}>
            <p className="mb-1 text-[11px] font-medium text-muted-foreground">{fromTeam ? "Команда Lumyn" : "Ви"} · {supportDate(reply.sent_at || reply.created_at)}{fromTeam ? " · поштою та в чаті" : " · у чаті"}</p>
            <p className="text-sm leading-relaxed whitespace-pre-wrap wrap-anywhere">{reply.message}</p>
          </article>
        })}
        {!replies?.length && <p className="text-center text-xs text-muted-foreground">Команда ще не відповіла — ви можете дописати своє звернення нижче.</p>}
      </div>
      {closed ? <div className="border-t px-5 py-6 text-center"><p className="text-sm text-muted-foreground">Це звернення закрите. Якщо питання залишилося — <Link href="/contact#support" className="underline underline-offset-2">напишіть нове</Link>.</p></div> : <SupportChat ticketId={id} token={token} />}
    </section>
    <p className="mt-5 text-xs leading-5 text-muted-foreground">Звернення доступне за персональним посиланням із листа підтримки. Не надсилайте його іншим — у чаті видно вашу переписку.</p>
  </>
}

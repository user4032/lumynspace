import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"
import { ArrowLeft, CheckCircle2, LifeBuoy, MessageCircle, ShieldCheck } from "lucide-react"
import { LegalShell } from "@/components/legal-shell"
import { SupportChat } from "@/components/support-chat"
import { Button } from "@/components/ui/button"
import { pageMeta } from "@/lib/seo"
import { getT } from "@/lib/i18n/server"
import { getSupabaseAdminClient } from "@/lib/supabase/admin"
import { getSupportAccessKey, verifySupportToken } from "@/lib/support-access"
import { supportDate, supportStatusLabel, SUPPORT_ID } from "@/lib/support-inbox"

export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getT()
  return pageMeta(t("support.thread.metaTitle"), t("support.thread.metaDesc"), "/support", locale)
}

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ t?: string | string[] }> }

async function AccessDenied() {
  const { t } = await getT()
  return <div className="rounded-3xl border border-dashed px-5 py-14 text-center"><ShieldCheck className="mx-auto mb-3 size-8 text-muted-foreground" /><h1 className="text-lg font-medium">{t("support.thread.deniedTitle")}</h1><p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">{t("support.thread.deniedBody")}</p><div className="mt-5 flex flex-wrap justify-center gap-3"><Button asChild variant="outline" className="rounded-full"><Link href="/support">{t("pub.myTickets")}</Link></Button><Button asChild className="rounded-full"><Link href="/contact#support">{t("pub.newTicket")}</Link></Button></div></div>
}

export default async function SupportThreadPage(props: Props) {
  const { t } = await getT()
  return <LegalShell>
    <div className="mx-auto max-w-3xl px-5 py-12 sm:py-16">
      <Suspense fallback={<p className="text-sm text-muted-foreground" aria-busy="true">{t("support.thread.loading")}</p>}><Thread {...props} /></Suspense>
    </div>
  </LegalShell>
}

async function Thread({ params, searchParams }: Props) {
  const { id } = await params
  const { t: tokenParam } = await searchParams
  const token = typeof tokenParam === "string" ? tokenParam : ""
  const { t, locale } = await getT()
  if (!SUPPORT_ID.test(id) || !token) return <AccessDenied />
  const admin = getSupabaseAdminClient()
  if (!admin) return <p role="alert" className="rounded-2xl border p-5 text-sm text-destructive">{t("support.thread.unavailable")}</p>
  const { data: ticket, error } = await admin.from("support_tickets").select("id,subject,message,email,status,created_at,last_reply_at").eq("id", id).eq("ready", true).maybeSingle()
  let authorized = false
  try { authorized = Boolean(ticket && verifySupportToken(token, id, ticket.email, getSupportAccessKey())) } catch { authorized = false }
  if (error || !ticket || !authorized) return <AccessDenied />
  const { data: replies } = await admin.from("support_replies").select("id,message,admin_id,provider_id,sent_at,created_at").eq("ticket_id", id).eq("state", "sent").order("created_at")
  const reference = id.slice(0, 8).toUpperCase(), closed = ticket.status === "closed"
  return <>
    <Link href="/support" className="mb-6 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> {t("support.thread.back")}</Link>
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0 flex-1"><p className="mb-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground"><span className="text-brand">#{reference}</span><span>·</span><span>{supportStatusLabel(ticket.status, locale)}</span><span>·</span><span>{t("support.thread.guest")}</span></p><h1 className="text-2xl font-semibold tracking-tight wrap-anywhere sm:text-3xl">{ticket.subject}</h1><p className="mt-2 text-xs text-muted-foreground">{t("support.thread.opened", { date: supportDate(ticket.created_at, locale) })}{ticket.last_reply_at ? ` · ${t("support.thread.updated", { date: supportDate(ticket.last_reply_at, locale) })}` : ""}</p></div>
      <Button asChild variant="outline" className="rounded-full"><Link href="/contact#support"><LifeBuoy className="size-4" /> {t("support.thread.new")}</Link></Button>
    </div>
    <section aria-label={t("support.thread.chatTitle", { reference })} className="mt-8 overflow-hidden rounded-3xl border bg-card shadow-sm">
      <div className="flex items-center gap-3 border-b bg-muted/30 px-5 py-4"><span className="grid size-9 shrink-0 place-items-center rounded-2xl bg-brand/10 text-brand"><MessageCircle className="size-4" /></span><div className="min-w-0 flex-1"><p className="text-sm font-medium">{t("support.thread.chatTitle", { reference })}</p><p className="text-xs text-muted-foreground">{t("support.thread.chatDesc")}</p></div><ShieldCheck className="size-4 shrink-0 text-muted-foreground" aria-label={t("support.thread.private")} /></div>
      <div className="space-y-5 px-5 py-6">
        <div className="ml-auto max-w-[85%] rounded-2xl rounded-br-md border border-brand/20 bg-brand/10 px-4 py-3"><p className="mb-1 flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground"><CheckCircle2 className="size-3" /> {t("support.thread.initial")}</p><p className="text-sm leading-relaxed whitespace-pre-wrap wrap-anywhere">{ticket.message}</p></div>
        {replies?.map(reply => {
          const fromTeam = Boolean(reply.admin_id)
          return <article key={reply.id} className={`max-w-[85%] rounded-2xl px-4 py-3 ${fromTeam ? "rounded-bl-md border bg-muted/40" : "ml-auto rounded-br-md border border-brand/20 bg-brand/10"}`}>
            <p className="mb-1 text-[11px] font-medium text-muted-foreground">{fromTeam ? t("support.thread.team") : t("support.thread.you")} · {supportDate(reply.sent_at || reply.created_at, locale)}{fromTeam ? ` · ${t("support.thread.byMail")}` : ` · ${t("support.thread.inChat")}`}</p>
            <p className="text-sm leading-relaxed whitespace-pre-wrap wrap-anywhere">{reply.message}</p>
          </article>
        })}
        {!replies?.length && <p className="text-center text-xs text-muted-foreground">{t("support.thread.noReplies")}</p>}
      </div>
      {closed ? <div className="border-t px-5 py-6 text-center"><p className="text-sm text-muted-foreground">{t("support.thread.closed")} <Link href="/contact#support" className="underline underline-offset-2">{t("support.thread.closedLink")}</Link>.</p></div> : <SupportChat ticketId={id} token={token} />}
    </section>
    <p className="mt-5 text-xs leading-5 text-muted-foreground">{t("support.thread.note")}</p>
  </>
}

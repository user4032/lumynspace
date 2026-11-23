import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"
import { cookies } from "next/headers"
import { ArrowUpRight, Inbox, MessageCircle, Plus } from "lucide-react"
import { LegalShell } from "@/components/legal-shell"
import { Button } from "@/components/ui/button"
import { pageMeta } from "@/lib/seo"
import { getSupabaseAdminClient } from "@/lib/supabase/admin"
import { SUPPORT_COOKIE, getSupportAccessKey, parseSupportCookie, verifySupportToken } from "@/lib/support-access"
import { supportDate, supportStatusLabel } from "@/lib/support-inbox"
import { getT } from "@/lib/i18n/server"

export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getT()
  return pageMeta(t("support.metaTitle"), t("support.metaDesc"), "/support", locale)
}

export default async function SupportPage() {
  const { t } = await getT()
  return <LegalShell>
    <div className="mx-auto max-w-3xl px-5 py-12 sm:py-16">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-xl"><p className="text-sm font-medium text-brand">{t("support.page.eyebrow")}</p><h1 className="mt-3 text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">{t("support.page.title")}</h1><p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">{t("support.page.intro")}</p></div>
        <Button asChild variant="outline" className="rounded-full"><Link href="/contact#support"><Plus className="size-4" /> {t("pub.newTicket")}</Link></Button>
      </div>
      <div className="mt-8"><Suspense fallback={<p className="text-sm text-muted-foreground" aria-busy="true">{t("support.page.loading")}</p>}><SupportTickets /></Suspense></div>
      <p className="mt-6 text-xs leading-5 text-muted-foreground">{t("support.page.note")}</p>
    </div>
  </LegalShell>
}

async function SupportTickets() {
  const { t, locale } = await getT()
  const entries = parseSupportCookie((await cookies()).get(SUPPORT_COOKIE)?.value)
  if (!entries.length) return <div className="rounded-3xl border border-dashed px-5 py-14 text-center"><Inbox className="mx-auto mb-3 size-8 text-muted-foreground" /><h2 className="font-medium">{t("support.page.emptyTitle")}</h2><p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">{t("support.page.emptyBody")}</p><Button asChild className="mt-5 rounded-full"><Link href="/contact#support">{t("support.page.emptyCta")}</Link></Button></div>
  const admin = getSupabaseAdminClient()
  if (!admin) return <p role="alert" className="rounded-2xl border p-5 text-sm text-destructive">{t("support.page.error")}</p>
  const { data: tickets, error } = await admin.from("support_tickets").select("id,subject,email,status,created_at,last_reply_at").in("id", entries.map(entry => entry.id)).eq("ready", true).order("created_at", { ascending: false })
  if (error) return <p role="alert" className="rounded-2xl border p-5 text-sm text-destructive">{t("support.page.error")}</p>
  const visible = entries.filter(entry => {
    const ticket = tickets?.find(item => item.id === entry.id)
    if (!ticket) return false
    try { return verifySupportToken(entry.token, entry.id, ticket.email, getSupportAccessKey()) } catch { return false }
  })
  if (!visible.length) return <div className="rounded-3xl border border-dashed px-5 py-14 text-center"><Inbox className="mx-auto mb-3 size-8 text-muted-foreground" /><h2 className="font-medium">{t("support.page.noValidTitle")}</h2><p className="mt-2 text-sm text-muted-foreground">{t("support.page.noValidBody")}</p></div>
  return <div className="space-y-3">{tickets!.filter(ticket => visible.some(entry => entry.id === ticket.id)).map(ticket => {
    const token = visible.find(entry => entry.id === ticket.id)!.token
    return <Link key={ticket.id} href={`/support/${ticket.id}?t=${encodeURIComponent(token)}`} className="group flex items-center gap-4 rounded-3xl border bg-card p-5 transition-colors hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring">
      <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-brand/10 text-brand"><MessageCircle className="size-5" /></span>
      <div className="min-w-0 flex-1"><div className="mb-1 flex flex-wrap gap-2 text-xs"><span className={ticket.status === "open" ? "text-brand" : "text-muted-foreground"}>{supportStatusLabel(ticket.status, locale)}</span><span className="text-muted-foreground">#{ticket.id.slice(0, 8).toUpperCase()}</span></div><h2 className="font-semibold wrap-anywhere">{ticket.subject}</h2><p className="mt-1 text-xs text-muted-foreground">{supportDate(ticket.last_reply_at || ticket.created_at, locale)}{ticket.last_reply_at ? ` · ${t("support.page.hasReply")}` : ""}</p></div>
      <ArrowUpRight className="size-4 shrink-0 text-muted-foreground transition-transform motion-safe:group-hover:translate-x-0.5 motion-safe:group-hover:-translate-y-0.5" />
    </Link>
  })}</div>
}

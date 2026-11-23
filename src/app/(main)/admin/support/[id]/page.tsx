import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeft, Mail, MessageSquare } from "lucide-react"
import { requireAdmin } from "@/lib/admin"
import { SUPPORT_ID, supportStatuses, supportDate, supportFiles } from "@/lib/support-inbox"
import { createSupportToken, getSupportAccessKey } from "@/lib/support-access"
import { supportEmailOrigin } from "@/lib/support-email"
import { SupportAttachmentButton, SupportReplyForm, SupportStatusButton } from "@/components/admin/support-ticket"

export default async function SupportTicketPage({ params }: PageProps<"/admin/support/[id]">) {
  const { supabase } = await requireAdmin()
  const { id } = await params
  if (!SUPPORT_ID.test(id)) notFound()
  const { data: ticket, error } = await supabase.from("support_tickets").select("*").eq("id", id).single()
  if (error?.code === "PGRST116" || !error && !ticket) notFound()
  if (error || !ticket) return <p role="alert" className="text-sm text-destructive">Не вдалося завантажити звернення. Спробуйте оновити сторінку.</p>
  const { data: replies, error: repliesError } = await supabase.from("support_replies").select("id,message,state,created_at,sent_at,admin_id,provider_id").eq("ticket_id", id).order("created_at")
  const pending = replies?.find(reply => reply.state === "pending")
  const origin = supportEmailOrigin(process.env.NEXT_PUBLIC_SITE_URL || "https://lumyn.space")
  let threadUrl = `${origin}/support`
  try { threadUrl = `${origin}/support/${id}?t=${encodeURIComponent(createSupportToken(id, ticket.email, getSupportAccessKey()))}` } catch { /* email link falls back to the support index */ }
  return <>
    <Link href="/admin/support" className="mb-6 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Усі звернення</Link>
    <div className="flex flex-wrap items-start justify-between gap-4"><div className="min-w-0 flex-1"><p className="mb-2 text-xs text-muted-foreground">#{id.slice(0, 8).toUpperCase()} · {supportStatuses[ticket.status]}</p><h1 className="text-2xl font-semibold tracking-tight wrap-anywhere">{ticket.subject}</h1><p className="mt-2 text-xs text-muted-foreground">{supportDate(ticket.created_at)}</p></div><SupportStatusButton id={id} closed={ticket.status === "closed"} /></div>
    <section className="mt-6 overflow-hidden rounded-2xl border"><div className="flex items-start gap-3 border-b bg-muted/30 px-5 py-4"><Mail className="mt-0.5 size-4 shrink-0 text-muted-foreground" /><div className="min-w-0"><h2 className="text-sm font-medium wrap-anywhere">{ticket.name || "Користувач Lumyn"}</h2><p className="mt-1 text-xs text-muted-foreground wrap-anywhere">{ticket.email}</p></div></div><p className="px-5 py-5 text-sm leading-7 whitespace-pre-wrap wrap-anywhere">{ticket.message}</p>{supportFiles(ticket.attachments).length > 0 && <div className="flex flex-wrap gap-2 border-t px-5 py-4">{supportFiles(ticket.attachments).map((file, index) => <SupportAttachmentButton key={file.path} ticketId={id} index={index} file={file} />)}</div>}</section>
    <section aria-label="Історія відповідей" className="mt-8 space-y-4"><h2 className="flex items-center gap-2 text-sm font-medium"><MessageSquare className="size-4" /> Історія переписки</h2>{repliesError ? <p role="alert" className="text-sm text-destructive">Не вдалося завантажити історію. Оновіть сторінку перед надсиланням.</p> : replies?.filter(reply => reply.state === "sent").map(reply => <article key={reply.id} className="rounded-2xl border bg-muted/20 p-5"><p className="mb-3 text-xs text-muted-foreground">{reply.admin_id ? "Команда Lumyn · поштовий лист" : reply.provider_id === "user" ? "Користувач · чат підтримки" : "Користувач"} · {supportDate(reply.sent_at || reply.created_at)}</p><p className="text-sm leading-7 whitespace-pre-wrap wrap-anywhere">{reply.message}</p></article>)}{!repliesError && !replies?.some(reply => reply.state === "sent") && <p className="text-sm text-muted-foreground">Ще не було відповідей на це звернення.</p>}</section>
    {!repliesError && <SupportReplyForm key={pending?.id ?? "new"} ticket={{ id, email: ticket.email, subject: ticket.subject, message: ticket.message, status: ticket.status }} pending={pending ? { id: pending.id, message: pending.message, createdAt: pending.created_at } : undefined} threadUrl={threadUrl} />}
  </>
}

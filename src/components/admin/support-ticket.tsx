"use client"

import { useRef, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Check, Eye, FileText, Loader2, Paperclip, RotateCcw, Send } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { openSupportAttachment, replyToSupport, setSupportStatus } from "@/lib/actions/support"
import { renderSupportReplyEmail } from "@/lib/support-email"
import { supportReplyRetryAllowed } from "@/lib/support-reply"
import { formatSupportBytes } from "@/lib/support-media"
import type { SupportFile, SupportTicket } from "@/lib/support-inbox"

export function SupportStatusButton({ id, closed }: { id: string; closed: boolean }) {
  const [busy, start] = useTransition(), router = useRouter()
  return <Button variant="outline" disabled={busy} onClick={() => start(async () => {
    try { const result = await setSupportStatus(id, closed ? "open" : "closed"); if (!result.ok) toast.error(result.error); else router.refresh() }
    catch { toast.error("Не вдалося змінити стан. Спробуйте ще раз.") }
  })}>{busy ? <Loader2 className="animate-spin" /> : closed ? <RotateCcw /> : <Check />}{closed ? "Відкрити знову" : "Закрити звернення"}</Button>
}

export function SupportAttachmentButton({ ticketId, index, file }: { ticketId: string; index: number; file: SupportFile }) {
  const [busy, start] = useTransition()
  return <Button variant="outline" className="h-auto max-w-full py-2 text-left" title="Завантажити приватне вкладення" disabled={busy} onClick={() => start(async () => {
    try { const result = await openSupportAttachment(ticketId, index); if ("error" in result) toast.error(result.error); else { const link = document.createElement("a"); link.href = result.url; link.download = file.filename; link.rel = "noreferrer"; document.body.append(link); link.click(); link.remove() } }
    catch { toast.error("Не вдалося відкрити вкладення.") }
  })}>{busy ? <Loader2 className="animate-spin" /> : <Paperclip />}<span className="min-w-0 truncate">{file.filename}</span><span className="shrink-0 text-xs text-muted-foreground">{formatSupportBytes(file.size)}</span></Button>
}

export function SupportReplyForm({ ticket, pending, threadUrl }: {
  ticket: Pick<SupportTicket, "id" | "email" | "subject" | "message" | "status">
  pending?: { id: string; message: string; createdAt: string }
  threadUrl?: string
}) {
  const [message, setMessage] = useState(pending?.message ?? ""), [preview, setPreview] = useState(false), [error, setError] = useState("")
  const [busy, start] = useTransition(), router = useRouter()
  const attempt = useRef<{ id: string; message: string } | null>(pending ? { id: pending.id, message: pending.message } : null)
  const inFlight = useRef(false)
  const expired = pending && !supportReplyRetryAllowed(pending.createdAt)
  if (ticket.status === "closed") return <p className="mt-6 rounded-2xl border border-dashed p-5 text-sm text-muted-foreground">Звернення закрите. Натисніть «Відкрити знову», щоб надіслати відповідь.</p>
  return <form noValidate className="mt-7 rounded-2xl border p-5" onSubmit={event => {
    event.preventDefault()
    if (inFlight.current || expired) return
    const body = message.trim()
    if (body.length < 2 || body.length > 10000) { setError("Введіть відповідь від 2 до 10 000 символів."); document.getElementById("support-reply-body")?.focus(); return }
    if (!attempt.current || attempt.current.message !== body) attempt.current = { id: crypto.randomUUID(), message: body }
    const id = attempt.current.id
    inFlight.current = true
    setError("")
    start(async () => {
      try {
        const result = await replyToSupport(ticket.id, id, body)
        if (!result.ok) setError(result.error)
        else { setMessage(""); attempt.current = null; setPreview(false); toast.success("Відповідь прийнята поштовим сервісом") }
        router.refresh()
      } catch { setError("З’єднання перервалося. Повторіть цю саму спробу; текст залишається тут."); router.refresh() }
      finally { inFlight.current = false }
    })
  }}>
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><label htmlFor="support-reply-body" className="font-semibold">Відповісти користувачу</label><Button type="button" size="sm" variant="ghost" onClick={() => setPreview(!preview)} title={preview ? "Повернутися до тексту відповіді" : "Переглянути оформлений лист"}>{preview ? <FileText /> : <Eye />}{preview ? "Редагувати" : "Перегляд листа"}</Button></div>
    <p className="mb-4 text-xs text-muted-foreground wrap-anywhere">Одержувач: {ticket.email}</p>
    {pending && <p role="status" className="mb-4 rounded-xl bg-muted p-3 text-sm leading-6 text-muted-foreground">{expired ? "Час безпечної повторної спроби минув. Перевірте статус листа в Resend перед новим надсиланням." : "Ця відповідь уже збережена, але надсилання ще не підтверджено. Повторна спроба використовує той самий лист."}</p>}
    <Textarea id="support-reply-body" className={preview ? "sr-only" : "min-h-48 rounded-xl"} value={message} maxLength={10000} disabled={busy || Boolean(pending)} onChange={event => { setMessage(event.target.value); setError("") }} placeholder="Напишіть відповідь — користувач отримає оформлений лист Lumyn." aria-invalid={Boolean(error)} aria-describedby={error ? "support-reply-error" : "support-reply-help"} />
    {preview && <iframe title="Попередній перегляд листа Lumyn" sandbox="" referrerPolicy="no-referrer" className="h-[520px] w-full rounded-xl border bg-white" srcDoc={renderSupportReplyEmail({ requestId: ticket.id, subject: ticket.subject, message: ticket.message, threadUrl }, message || "Тут буде ваша відповідь.")} />}
    {error && <p id="support-reply-error" role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
    <div className="mt-4 flex flex-wrap items-center justify-between gap-4"><p id="support-reply-help" className="max-w-sm text-xs leading-5 text-muted-foreground">У листі буде кнопка чату з цим зверненням — користувач зможе відповісти без входу в акаунт. Відповідь з’явиться тут і сповістить поштою.</p><Button type="submit" disabled={busy || Boolean(expired)} className="rounded-full">{busy ? <Loader2 className="animate-spin" /> : <Send />}{busy ? "Надсилаємо…" : pending ? "Повторити надсилання" : "Надіслати відповідь"}</Button></div>
  </form>
}

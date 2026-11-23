"use client"

import { useEffect, useRef, useState, useTransition, type FormEvent } from "react"
import { useRouter } from "next/navigation"
import { Loader2, MessageCircle, Send } from "lucide-react"
import { toast } from "sonner"
import { replyToSupportAsUser, rememberSupportTicket } from "@/lib/actions/support"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export function SupportChat({ ticketId, token, compact = false }: { ticketId: string; token: string; compact?: boolean }) {
  const [message, setMessage] = useState(""), [error, setError] = useState("")
  const [busy, start] = useTransition()
  const attempt = useRef<{ id: string; message: string } | null>(null)
  const inFlight = useRef(false)
  const router = useRouter()

  useEffect(() => {
    start(async () => { try { await rememberSupportTicket(ticketId, token) } catch { /* the email link still works without saving it to this browser */ } })
  }, [ticketId, token, start])

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (inFlight.current || busy) return
    const body = message.trim()
    if (body.length < 2 || body.length > 5000) { setError("Напишіть повідомлення від 2 до 5000 символів."); return }
    if (!attempt.current || attempt.current.message !== body) attempt.current = { id: crypto.randomUUID(), message: body }
    const replyId = attempt.current.id
    inFlight.current = true
    setError("")
    start(async () => {
      try {
        const result = await replyToSupportAsUser(token, ticketId, replyId, body)
        if (!result.ok) setError(result.error)
        else { setMessage(""); attempt.current = null; toast.success("Відповідь надіслана"); router.refresh() }
      } catch { setError("З’єднання перервалося. Текст залишився у чаті — спробуйте ще раз.") }
      finally { inFlight.current = false }
    })
  }

  return <form onSubmit={onSubmit} className={cn("border-t bg-muted/20 p-4", compact && "p-3")}>
    <label htmlFor={`support-chat-${ticketId}`} className="mb-2 flex items-center gap-2 text-xs font-medium text-muted-foreground"><MessageCircle className="size-3.5" /> Написати відповідь у чаті</label>
    <textarea id={`support-chat-${ticketId}`} value={message} maxLength={5000} rows={compact ? 2 : 3} disabled={busy}
      onChange={event => { setMessage(event.target.value); setError("") }}
      placeholder="Доповніть своє звернення або поставте нове запитання…"
      aria-invalid={Boolean(error)} aria-describedby={error ? `support-chat-error-${ticketId}` : undefined}
      className="w-full resize-y rounded-xl border bg-background px-3 py-2.5 text-sm leading-relaxed outline-none transition-shadow focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60 motion-reduce:transition-none" />
    {error && <p id={`support-chat-error-${ticketId}`} role="alert" className="mt-2 text-xs text-destructive">{error}</p>}
    <div className="mt-3 flex items-center justify-between gap-3">
      <p className="text-[11px] leading-4 text-muted-foreground">Відповідь побачить команда підтримки</p>
      <Button type="submit" size={compact ? "sm" : "default"} disabled={busy || message.trim().length < 2} className="rounded-full">
        {busy ? <Loader2 className="animate-spin motion-reduce:animate-none" /> : <Send className="size-4" />}{busy ? "Надсилаємо…" : "Надіслати"}
      </Button>
    </div>
  </form>
}

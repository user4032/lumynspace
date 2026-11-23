import { renderSupportReplyEmail, renderSupportUserReplyEmail, supportEmailOrigin } from "./support-email"
import type { SupportTicket } from "./support-inbox"

export type SupportMailPayload = { from: string; to: string[]; reply_to: string; subject: string; text: string; html: string }
export function createSupportReplyPayload(ticket: Pick<SupportTicket, "id" | "email" | "subject" | "message">, message: string, from: string, replyTo: string, site = "https://lumyn.space", threadUrl?: string): SupportMailPayload {
  const origin = supportEmailOrigin(site), reference = ticket.id.slice(0, 8).toUpperCase()
  const chat = threadUrl || `${origin}/support`
  return { from, to: [ticket.email], reply_to: replyTo, subject: `Re: [Lumyn #${reference}] ${ticket.subject}`,
    text: `Відповідь команди Lumyn · #${reference}\n\n${ticket.subject}\n\n${message}\n\nЗ турботою,\nКоманда Lumyn\n\nВаше звернення:\n${ticket.message}\n\nВідповісти в чаті: ${chat}\nПідтримка: ${origin}/contact#support\nПриватність: ${origin}/privacy`,
    html: renderSupportReplyEmail({ requestId: ticket.id, subject: ticket.subject, message: ticket.message, threadUrl: chat }, message, origin) }
}

export function createSupportUserReplyNotification(ticket: Pick<SupportTicket, "id" | "email" | "subject" | "message">, message: string, from: string, to: string, adminUrl: string, site = "https://lumyn.space"): SupportMailPayload {
  const origin = supportEmailOrigin(site), reference = ticket.id.slice(0, 8).toUpperCase()
  return { from, to: [to], reply_to: ticket.email, subject: `Re: [Lumyn #${reference}] ${ticket.subject}`,
    text: `Користувач відповів у чаті звернення Lumyn · #${reference}\n\n${ticket.subject}\n\n${message}\n\nВідкрити звернення: ${adminUrl}\n\nLumyn: ${origin}`,
    html: renderSupportUserReplyEmail({ requestId: ticket.id, subject: ticket.subject, message: ticket.message }, message, adminUrl, origin) }
}

export async function sendSupportMail(payload: SupportMailPayload, idempotencyKey: string, key: string, fetcher: typeof fetch = fetch): Promise<string | null> {
  try {
    const response = await fetcher("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "Idempotency-Key": idempotencyKey }, body: JSON.stringify(payload), signal: AbortSignal.timeout(20000) })
    if (!response.ok) return null
    const result = await response.json()
    return typeof result?.id === "string" && result.id.length > 0 ? result.id : null
  } catch { return null }
}

export async function sendSupportReplyMail(payload: SupportMailPayload, id: string, key: string, fetcher: typeof fetch = fetch) {
  return sendSupportMail(payload, `support-reply/${id}`, key, fetcher)
}

export async function sendSupportUserReplyMail(payload: SupportMailPayload, id: string, key: string, fetcher: typeof fetch = fetch) {
  return sendSupportMail(payload, `support-user-reply/${id}`, key, fetcher)
}

export function supportReplyRetryAllowed(createdAt: string, now = Date.now()) {
  const age = now - Date.parse(createdAt)
  return Number.isFinite(age) && age >= -60000 && age < 23 * 3600000
}

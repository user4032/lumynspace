import { renderSupportReplyEmail, supportEmailOrigin } from "./support-email"
import type { SupportTicket } from "./support-inbox"

export type SupportMailPayload = { from: string; to: string[]; reply_to: string; subject: string; text: string; html: string }
export function createSupportReplyPayload(ticket: Pick<SupportTicket, "id" | "email" | "subject" | "message">, message: string, from: string, replyTo: string, site = "https://lumyn.space"): SupportMailPayload {
  const origin = supportEmailOrigin(site), reference = ticket.id.slice(0, 8).toUpperCase()
  return { from, to: [ticket.email], reply_to: replyTo, subject: `Re: [Lumyn #${reference}] ${ticket.subject}`,
    text: `Відповідь команди Lumyn · #${reference}\n\n${ticket.subject}\n\n${message}\n\nЗ турботою,\nКоманда Lumyn\n\nВаше звернення:\n${ticket.message}\n\nLumyn: ${origin}\nПідтримка: ${origin}/contact#support\nПриватність: ${origin}/privacy`,
    html: renderSupportReplyEmail({ requestId: ticket.id, subject: ticket.subject, message: ticket.message }, message, origin) }
}

export async function sendSupportReplyMail(payload: SupportMailPayload, id: string, key: string, fetcher: typeof fetch = fetch): Promise<string | null> {
  try {
    const response = await fetcher("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "Idempotency-Key": `support-reply/${id}` }, body: JSON.stringify(payload), signal: AbortSignal.timeout(20000) })
    if (!response.ok) return null
    const result = await response.json()
    return typeof result?.id === "string" && result.id.length > 0 ? result.id : null
  } catch { return null }
}

export function supportReplyRetryAllowed(createdAt: string, now = Date.now()) {
  const age = now - Date.parse(createdAt)
  return Number.isFinite(age) && age >= -60000 && age < 23 * 3600000
}

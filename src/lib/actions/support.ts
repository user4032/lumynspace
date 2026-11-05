"use server"

import { revalidatePath } from "next/cache"
import { requireAdmin } from "@/lib/admin"
import { getSupabaseAdminClient } from "@/lib/supabase/admin"
import { SUPPORT_ID, supportFiles } from "@/lib/support-inbox"
import { createSupportReplyPayload, sendSupportReplyMail, supportReplyRetryAllowed, type SupportMailPayload } from "@/lib/support-reply"
import { validSupportEmail } from "@/lib/support-validation"
import type { Json } from "@/types/database"

type Result = { ok: true } | { ok: false; error: string }
const refresh = (id: string) => { revalidatePath("/admin/support"); revalidatePath(`/admin/support/${id}`) }

export async function replyToSupport(ticketId: string, requestId: string, body: string): Promise<Result> {
  const { supabase, userId } = await requireAdmin()
  if (!SUPPORT_ID.test(ticketId) || !SUPPORT_ID.test(requestId) || typeof body !== "string" || body.trim().length < 2 || body.trim().length > 10000 || body.includes("\0")) return { ok: false, error: "Відповідь має містити від 2 до 10 000 символів." }
  const admin = getSupabaseAdminClient()
  const key = process.env.RESEND_API_KEY?.trim() || (process.env.SMTP_HOST === "smtp.resend.com" ? process.env.SMTP_PASS : undefined)
  const replyTo = process.env.SUPPORT_TO?.trim() ?? ""
  if (!admin || !key || !validSupportEmail(replyTo)) return { ok: false, error: "Надсилання відповідей ще не налаштовано." }
  const { data: ticket, error: ticketError } = await supabase.from("support_tickets").select("*").eq("id", ticketId).single()
  if (ticketError || !ticket) return { ok: false, error: "Не вдалося відкрити звернення." }
  if (ticket.status === "closed") return { ok: false, error: "Спочатку відкрийте закрите звернення." }
  const message = body.trim()
  const existingReply = await admin.from("support_replies").select("*").eq("id", requestId).maybeSingle()
  let reply = existingReply.data
  const error = existingReply.error
  if (error) return { ok: false, error: "Не вдалося завантажити історію відповідей." }
  if (!reply) {
    const payload = createSupportReplyPayload(ticket, message, process.env.MAIL_FROM?.trim() || "Lumyn <hello@lumyn.space>", replyTo, process.env.NEXT_PUBLIC_SITE_URL || "https://lumyn.space")
    const inserted = await admin.from("support_replies").insert({ id: requestId, ticket_id: ticketId, admin_id: userId, message, mail_payload: payload as unknown as Json }).select("*").single()
    if (inserted.error) {
      if (inserted.error.code !== "23505") return { ok: false, error: "Не вдалося зберегти відповідь. Текст залишається в редакторі." }
      const existing = await admin.from("support_replies").select("*").eq("id", requestId).maybeSingle()
      reply = existing.data
      if (!reply) { refresh(ticketId); return { ok: false, error: "Інший адміністратор уже готує відповідь. Оновіть звернення." } }
    } else reply = inserted.data
  }
  if (!reply || reply.ticket_id !== ticketId || reply.message !== message) return { ok: false, error: "Ця спроба вже містить іншу відповідь. Оновіть звернення." }
  if (reply.state === "sent") { refresh(ticketId); return { ok: true } }
  if (!supportReplyRetryAllowed(reply.created_at)) return { ok: false, error: "Минуло понад 23 години. Перевірте цей лист у Resend перед повторним надсиланням, щоб уникнути дублювання." }
  const providerId = await sendSupportReplyMail(reply.mail_payload as unknown as SupportMailPayload, reply.id, key)
  if (!providerId) { refresh(ticketId); return { ok: false, error: "Поштовий сервіс не підтвердив надсилання. Повторіть цю саму відповідь; її текст уже збережено." } }
  const sentAt = new Date().toISOString()
  const { error: savedError } = await admin.from("support_replies").update({ state: "sent", provider_id: providerId, sent_at: sentAt }).eq("id", reply.id)
  if (savedError) return { ok: false, error: "Лист прийнято поштовим сервісом, але не вдалося оновити історію. Повторіть цю саму спробу." }
  await admin.from("support_tickets").update({ status: "replied", last_reply_at: sentAt }).eq("id", ticketId).neq("status", "closed")
  refresh(ticketId)
  return { ok: true }
}

export async function setSupportStatus(id: string, status: "open" | "closed"): Promise<Result> {
  const { supabase } = await requireAdmin()
  if (!SUPPORT_ID.test(id) || !["open", "closed"].includes(status)) return { ok: false, error: "Некоректне звернення." }
  const { data, error } = await supabase.from("support_tickets").update({ status }).eq("id", id).select("id").maybeSingle()
  if (error || !data) return { ok: false, error: "Не вдалося змінити стан звернення." }
  refresh(id)
  return { ok: true }
}

export async function openSupportAttachment(id: string, index: number): Promise<{ url: string } | { error: string }> {
  const { supabase } = await requireAdmin()
  if (!SUPPORT_ID.test(id) || !Number.isInteger(index) || index < 0 || index > 4) return { error: "Некоректне вкладення." }
  const { data } = await supabase.from("support_tickets").select("attachments").eq("id", id).single()
  const file = data && supportFiles(data.attachments)[index]
  const admin = getSupabaseAdminClient()
  if (!file || !file.path.startsWith(`${id}/`) || !admin) return { error: "Вкладення не знайдено." }
  const { data: signed, error } = await admin.storage.from("support-media").createSignedUrl(file.path, 60, { download: file.filename })
  if (error || !signed) return { error: "Не вдалося відкрити вкладення. Спробуйте ще раз." }
  return { url: signed.signedUrl }
}

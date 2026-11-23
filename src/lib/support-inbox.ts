import type { Json } from "@/types/database"
import { DEFAULT_LOCALE, INTL_LOCALES, type Locale } from "./i18n/config"
import { translate } from "./i18n/translate"

export const SUPPORT_ID = /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i
export const supportStatuses = { open: "Нове", replied: "Відповіли", closed: "Закрите" } as const
export type SupportStatus = keyof typeof supportStatuses
const statusKeys = { open: "support.status.open", replied: "support.status.replied", closed: "support.status.closed" } as const

export function supportStatusLabel(status: SupportStatus, locale: Locale = DEFAULT_LOCALE) {
  return translate(locale, statusKeys[status])
}
export type SupportFile = { path: string; filename: string; mime: string; size: number }
export type SupportTicket = {
  id: string; fingerprint: string; email: string; name: string; subject: string; message: string
  attachments: Json; ready: boolean; status: SupportStatus; created_at: string; last_reply_at: string | null
}
export type SupportReply = {
  id: string; ticket_id: string; admin_id: string | null; message: string; mail_payload: Json
  state: "pending" | "sent"; provider_id: string | null; created_at: string; sent_at: string | null
}
export function supportFiles(value: Json): SupportFile[] {
  if (!Array.isArray(value)) return []
  return value.filter((file): file is Record<string, Json> & SupportFile => Boolean(file && typeof file === "object" && !Array.isArray(file)
    && typeof file.path === "string" && typeof file.filename === "string" && typeof file.mime === "string" && typeof file.size === "number"))
}
export function supportDate(value: string, locale: Locale = DEFAULT_LOCALE) { return new Date(value).toLocaleString(INTL_LOCALES[locale], { timeZone: "Europe/Kyiv", dateStyle: "medium", timeStyle: "short" }) }

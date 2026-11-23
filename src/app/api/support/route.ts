import { NextResponse, type NextRequest } from "next/server"
import nodemailer from "nodemailer"
import { createSupportEmail, createSupportHandler, validSupportEmail } from "@/lib/support-request"
import { storeSupportRequest } from "@/lib/support-storage"
import { SUPPORT_COOKIE, supportCookieOptions, withSupportAccessEntry } from "@/lib/support-access"
import { resolveLocale } from "@/lib/i18n/config"

const handle = createSupportHandler({
  origin: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://lumyn.space").origin,
  store: storeSupportRequest,
  configured: () => Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS && validSupportEmail(process.env.SUPPORT_TO?.trim() ?? "")),
  send: async input => {
    const to = process.env.SUPPORT_TO!.trim(), port = Number(process.env.SMTP_PORT ?? 587)
    const transport = nodemailer.createTransport({ host: process.env.SMTP_HOST, port, secure: port === 465, requireTLS: port !== 465,
      auth: { user: process.env.SMTP_USER!, pass: process.env.SMTP_PASS! }, connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 20000 })
    const result = await transport.sendMail(createSupportEmail(input, process.env.MAIL_FROM?.trim() || "Lumyn <hello@lumyn.space>", to, process.env.NEXT_PUBLIC_SITE_URL || "https://lumyn.space"))
    return result.accepted.some(address => String(address).toLowerCase() === to.toLowerCase())
  },
})

export async function POST(request: NextRequest) {
  const response = await handle(request, resolveLocale(request.headers.get("x-lumyn-locale")))
  if (response.status !== 200) return response
  const body: unknown = await response.clone().json().catch(() => null)
  if (!body || typeof body !== "object" || typeof (body as { ticketId?: unknown }).ticketId !== "string" || typeof (body as { token?: unknown }).token !== "string") return response
  const { ticketId, token } = body as { ticketId: string; token: string }
  const next = NextResponse.json(body, { headers: { "Cache-Control": "no-store" } })
  next.cookies.set(SUPPORT_COOKIE, withSupportAccessEntry(request.cookies.get(SUPPORT_COOKIE)?.value, { id: ticketId, token }), supportCookieOptions())
  return next
}

import nodemailer from "nodemailer"
import { createSupportEmail, createSupportHandler, validSupportEmail } from "@/lib/support-request"
import { storeSupportRequest } from "@/lib/support-storage"

export const POST = createSupportHandler({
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

import type { SupportRequest } from "./support-request"
import { formatSupportBytes } from "./support-media"

const escape = (text: string) => text.replace(/[&<>"']/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]!)

export function supportEmailOrigin(site: string) {
  const url = new URL(site)
  if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error("Invalid support email site")
  return url.origin
}

export function renderSupportReplyEmail(input: Pick<SupportRequest, "subject" | "message" | "requestId"> & { threadUrl?: string }, answer: string, site = "https://lumyn.space") {
  const base = supportEmailOrigin(site), reference = input.requestId.slice(0, 8).toUpperCase()
  const threadUrl = input.threadUrl || `${base}/support`
  const links = [["Lumyn", "/"], ["Оновлення", "/updates"], ["Підтримка", "/contact#support"], ["Приватність", "/privacy"]]
    .map(([label, path]) => `<a href="${escape(base + path)}" style="color:#71717a;text-decoration:underline;display:inline-block;margin:0 12px 8px 0">${label}</a>`).join("")
  return `<!doctype html><html lang="uk"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Відповідь Lumyn #${reference}</title></head>
<body style="margin:0;padding:0;background:#f4f4f5;font-family:Arial,Helvetica,sans-serif;color:#18181b">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">Команда Lumyn відповіла на ваше звернення · #${reference}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:28px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;border:1px solid #e4e4e7;border-radius:20px;overflow:hidden;background:#fff">
<tr><td style="padding:24px 28px;background:#0b0b0c;border-radius:19px 19px 0 0"><a href="${escape(base)}" style="color:#fff;text-decoration:none"><img src="${escape(base)}/icon-192.png" width="40" height="40" alt="Lumyn" style="display:inline-block;vertical-align:middle;border:0;border-radius:12px"><span style="display:inline-block;vertical-align:middle;margin-left:10px;font-size:24px;font-weight:bold;letter-spacing:-1px;color:#fff">Lumyn</span></a><p style="margin:16px 0 0;color:#a1a1aa;font-size:12px;letter-spacing:1px">ПІДТРИМКА · #${reference}</p></td></tr>
<tr><td style="padding:28px 28px 20px"><p style="margin:0 0 8px;color:#71717a;font-size:13px">Відповідь команди Lumyn</p><h1 style="margin:0;font-size:24px;line-height:1.3;word-break:break-word">${escape(input.subject)}</h1></td></tr>
<tr><td style="padding:0 28px 28px"><div style="font-size:15px;line-height:1.8;word-break:break-word">${escape(answer).replace(/\r\n?|\n/g, "<br>")}</div><p style="margin:24px 0 0;font-size:14px;color:#71717a">З турботою,<br><strong style="color:#27272a">Команда Lumyn</strong></p></td></tr>
<tr><td style="padding:0 28px 28px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-radius:12px;background:#f4f4f5"><tr><td style="padding:16px"><p style="margin:0 0 8px;font-size:12px;color:#71717a">ВАШЕ ЗВЕРНЕННЯ · #${reference}</p><div style="font-size:13px;line-height:1.7;color:#52525b;word-break:break-word">${escape(input.message).replace(/\r\n?|\n/g, "<br>")}</div></td></tr></table></td></tr>
<tr><td style="padding:0 28px 28px"><a href="${escape(threadUrl)}" style="display:inline-block;padding:14px 20px;border-radius:12px;background:#18181b;color:#fff;text-decoration:none;font-size:14px;font-weight:bold">Відповісти в чаті підтримки ↗</a><p style="margin:12px 0 0;font-size:12px;line-height:1.6;color:#71717a">Відкрийте вікно звернення: побачите всю переписку й зможете написати нам ще. Входити в акаунт не потрібно. Також можна просто відповісти на цей лист.</p></td></tr>
<tr><td style="padding:20px 28px;border-top:1px solid #e4e4e7;font-size:12px;line-height:1.6;color:#71717a">${links}<p style="margin:5px 0 0">Lumyn · Спокійний простір для ваших ідей.</p></td></tr>
</table></td></tr></table></body></html>`
}

export function renderSupportUserReplyEmail(input: Pick<SupportRequest, "subject" | "message" | "requestId">, answer: string, adminUrl: string, site = "https://lumyn.space") {
  const base = supportEmailOrigin(site), reference = input.requestId.slice(0, 8).toUpperCase()
  return `<!doctype html><html lang="uk"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Відповідь користувача Lumyn #${reference}</title></head>
<body style="margin:0;padding:0;background:#f4f4f5;font-family:Arial,Helvetica,sans-serif;color:#18181b">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:28px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;border:1px solid #e4e4e7;border-radius:20px;overflow:hidden;background:#fff">
<tr><td style="padding:24px 28px;background:#0b0b0c;border-radius:19px 19px 0 0"><a href="${escape(base)}" style="color:#fff;text-decoration:none"><img src="${escape(base)}/icon-192.png" width="40" height="40" alt="Lumyn" style="display:inline-block;vertical-align:middle;border:0;border-radius:12px"><span style="display:inline-block;vertical-align:middle;margin-left:10px;font-size:24px;font-weight:bold;letter-spacing:-1px;color:#fff">Lumyn</span></a><p style="margin:16px 0 0;color:#a1a1aa;font-size:12px;letter-spacing:1px">НОВА ВІДПОВІДЬ · #${reference}</p></td></tr>
<tr><td style="padding:28px 28px 8px"><p style="margin:0 0 8px;color:#71717a;font-size:13px">Користувач написав у чаті звернення</p><h1 style="margin:0;font-size:22px;line-height:1.3;word-break:break-word">${escape(input.subject)}</h1></td></tr>
<tr><td style="padding:12px 28px 24px"><div style="border-radius:12px;background:#f4f4f5;padding:16px;font-size:15px;line-height:1.8;word-break:break-word">${escape(answer).replace(/\r\n?|\n/g, "<br>")}</div></td></tr>
<tr><td style="padding:0 28px 28px"><a href="${escape(adminUrl)}" style="display:inline-block;padding:14px 20px;border-radius:12px;background:#18181b;color:#fff;text-decoration:none;font-size:14px;font-weight:bold">Відкрити звернення ↗</a></td></tr>
<tr><td style="padding:20px 28px;border-top:1px solid #e4e4e7;font-size:12px;color:#71717a">Lumyn · Спокійний простір для ваших ідей.</td></tr>
</table></td></tr></table></body></html>`
}

export function renderSupportEmail(input: SupportRequest, site = "https://lumyn.space") {
  const base = supportEmailOrigin(site), reference = input.requestId.slice(0, 8).toUpperCase()
  const reply = `mailto:${encodeURIComponent(input.email)}?subject=${encodeURIComponent(`Re: [Lumyn #${reference}] ${input.subject}`)}`
  const ticketUrl = `${base}/admin/support/${encodeURIComponent(input.requestId)}`
  const links = [["Відкрити Lumyn", "/"], ["Оновлення", "/updates"], ["Підтримка", "/contact"], ["Приватність", "/privacy"]]
    .map(([label, path]) => `<a href="${escape(base + path)}" style="color:#71717a;text-decoration:underline;display:inline-block;margin:0 10px 8px 0">${label}</a>`).join("")
  const attachments = input.attachments?.length ? `<tr><td style="padding:0 28px 24px"><p style="margin:0 0 10px;color:#71717a;font-size:12px;font-weight:bold">ВКЛАДЕННЯ · ${input.attachments.length}</p><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${input.attachments.map(file => `<tr><td style="padding:10px 12px;border:1px solid #e4e4e7;font-size:13px;color:#27272a;word-break:break-word">${escape(file.filename)}<span style="color:#71717a"> · ${formatSupportBytes(file.content.length)}</span></td></tr>`).join("")}</table><p style="margin:8px 0 0;font-size:12px;line-height:1.5;color:#71717a">Файли прикріплені до цього листа.</p></td></tr>` : ""
  return `<!doctype html><html lang="uk"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Звернення Lumyn #${reference}</title></head>
<body style="margin:0;padding:0;background:#f4f4f5;font-family:Arial,Helvetica,sans-serif;color:#18181b">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">Нове звернення до підтримки Lumyn · #${reference}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f4f4f5"><tr><td align="center" style="padding:28px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;border:1px solid #e4e4e7;border-radius:20px;overflow:hidden;background:#ffffff">
<tr><td style="padding:24px 28px;background:#0b0b0c;border-radius:19px 19px 0 0"><a href="${escape(base)}" style="color:#ffffff;text-decoration:none"><img src="${escape(base)}/icon-192.png" width="40" height="40" alt="Lumyn" style="display:inline-block;vertical-align:middle;border:0;border-radius:12px"><span style="display:inline-block;vertical-align:middle;margin-left:10px;font-size:24px;font-weight:bold;letter-spacing:-1px;color:#ffffff">Lumyn</span></a><p style="margin:16px 0 0;color:#a1a1aa;font-size:12px;letter-spacing:1px">ПІДТРИМКА · #${reference}</p></td></tr>
<tr><td style="padding:28px 28px 20px"><p style="margin:0 0 8px;color:#71717a;font-size:13px">Нове звернення</p><h1 style="margin:0;font-size:24px;line-height:1.3;letter-spacing:-.5px;word-break:break-word">${escape(input.subject)}</h1></td></tr>
<tr><td style="padding:0 28px 24px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-radius:12px;background:#f4f4f5"><tr><td style="padding:16px"><p style="margin:0 0 5px;font-size:12px;color:#71717a">Від користувача</p><p style="margin:0;font-size:15px;font-weight:bold;word-break:break-word">${escape(input.name || "Користувач Lumyn")}</p><p style="margin:8px 0 0;font-size:13px;word-break:break-word"><a href="${escape(reply)}" style="color:#3f3f46;text-decoration:underline">${escape(input.email)}</a></p></td></tr></table></td></tr>
<tr><td style="padding:0 28px 28px"><p style="margin:0 0 10px;font-size:12px;font-weight:bold;color:#71717a">ПОВІДОМЛЕННЯ</p><div style="font-size:15px;line-height:1.75;color:#27272a;word-break:break-word">${escape(input.message).replace(/\r\n?|\n/g, "<br>")}</div></td></tr>
${attachments}
<tr><td style="padding:0 28px 28px"><a href="${escape(ticketUrl)}" style="display:inline-block;border-radius:12px;background:#18181b;color:#ffffff;padding:14px 20px;font-size:14px;font-weight:bold;text-decoration:none">Відповісти в Lumyn ↗</a><p style="margin:12px 0 0;font-size:12px;line-height:1.6;color:#71717a">Відкрийте звернення в адмінці, щоб надіслати користувачу оформлений лист Lumyn. Звичайна відповідь із пошти не з’явиться в історії звернення.</p></td></tr>
<tr><td style="padding:20px 28px;border-top:1px solid #e4e4e7;font-size:12px;line-height:1.6;color:#71717a">${links}<p style="margin:5px 0 0">Lumyn · Спокійний простір для ваших ідей.</p></td></tr>
</table></td></tr></table></body></html>`
}

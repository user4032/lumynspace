import { createHash } from "node:crypto"
import { inspectSupportMedia, SUPPORT_MEDIA, supportFileError } from "./support-media"
import { validateSupportFields } from "./support-validation"
import { renderSupportEmail, supportEmailOrigin } from "./support-email"
import { createSupportToken, getSupportAccessKey } from "./support-access"
export { validSupportEmail } from "./support-validation"

export type SupportAttachment = { filename: string; content: Buffer; contentType: string; contentDisposition: "attachment" }
export type SupportRequest = { email: string; name: string; subject: string; message: string; requestId: string; attachments?: SupportAttachment[] }
export function createSupportEmail(input: SupportRequest, from: string, to: string, site = "https://lumyn.space") {
  const origin = supportEmailOrigin(site)
  return { from, to, replyTo: input.email,
    subject: `[Lumyn #${input.requestId.slice(0, 8).toUpperCase()}] ${input.subject}`,
    text: `Звернення до підтримки Lumyn\n\nІм’я: ${input.name || "Не вказано"}\nEmail для відповіді: ${input.email}\nТема: ${input.subject}\n\n${input.message}\n\nВідповісти оформленим листом: ${origin}/admin/support/${encodeURIComponent(input.requestId)}\n\nLumyn: ${origin}\nПідтримка: ${origin}/contact\nПриватність: ${origin}/privacy`,
    html: renderSupportEmail(input, origin),
    ...(input.attachments?.length ? { attachments: input.attachments } : {}),
    disableFileAccess: true, disableUrlAccess: true }
}

export function parseSupportRequest(value: unknown): SupportRequest | null {
  if (!value || typeof value !== "object") return null
  const input = value as Record<string, unknown>
  if (!["email", "subject", "message", "requestId"].every(key => typeof input[key] === "string") || (input.name !== undefined && typeof input.name !== "string")) return null
  const email = String(input.email).trim().toLowerCase(), name = String(input.name ?? "").trim(), subject = String(input.subject).trim(), message = String(input.message).trim(), requestId = String(input.requestId)
  if (Object.keys(validateSupportFields({ email, name, subject, message })).length || !/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i.test(requestId)) return null
  return { email, name, subject, message, requestId }
}

export function createSupportHandler({ send, store, configured, origin, now = Date.now }: {
  send: (request: SupportRequest) => Promise<boolean>; store?: (request: SupportRequest) => Promise<"created" | "existing">; configured: () => boolean; origin: string; now?: () => number
}) {
  const buckets = new Map<string, { count: number; expires: number }>()
  const deliveries = new Map<string, { fingerprint: string; expires: number; result: Promise<boolean> }>()
  let readers = 0
  const hash = (value: string) => createHash("sha256").update(value).digest("hex")
  const json = (status: number, body: object) => Response.json(body, { status, headers: { "Cache-Control": "no-store", ...(status === 429 ? { "Retry-After": "3600" } : {}) } })
  return async (request: Request) => {
    if (request.headers.get("origin") !== origin || request.headers.get("sec-fetch-site") === "cross-site") return json(403, { error: "Надсилайте звернення зі сторінки контактів Lumyn." })
    const contentType = request.headers.get("content-type") ?? ""
    const multipart = contentType.startsWith("multipart/form-data;")
    if (!multipart && !contentType.startsWith("application/json")) return json(415, { error: "Непідтримуваний формат звернення." })
    if (readers >= 4) return json(429, { error: "Зараз надходить багато звернень. Спробуйте ще раз трохи пізніше." })
    let input: unknown
    let files: File[] = []
    readers++
    try {
      const reader = request.body?.getReader()
      if (!reader) throw new Error("empty")
      const chunks: Uint8Array[] = []; let size = 0
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        size += value.length
        if (size > (multipart ? SUPPORT_MEDIA.maxTotalBytes + 65536 : 16384)) { await reader.cancel(); throw new Error("size") }
        chunks.push(value)
      }
      const bytes = Buffer.concat(chunks)
      if (multipart) {
        const form = await new Response(bytes, { headers: { "Content-Type": contentType } }).formData()
        const fields = ["email", "name", "subject", "message", "requestId", "company"]
        for (const [name, value] of form) if (!fields.includes(name) && name !== "files" || fields.includes(name) && (typeof value !== "string" || value.length > 10000 || form.getAll(name).length > 1)) throw new Error("field")
        input = Object.fromEntries(fields.map(name => [name, form.get(name) ?? ""]))
        const media = form.getAll("files")
        if (media.some(file => typeof file === "string")) throw new Error("file")
        files = media as File[]
      } else input = JSON.parse(bytes.toString("utf8"))
    } catch { return json(400, { error: "Не вдалося прочитати звернення. Перевірте текст і розмір вкладень та спробуйте ще раз." }) }
    finally { readers-- }
    if (input && typeof input === "object" && typeof (input as { company?: unknown }).company === "string" && (input as { company: string }).company) return json(200, { ok: true })
    const data = parseSupportRequest(input)
    if (!data) return json(400, { error: "Перевірте email, тему (3–120 символів) і повідомлення (10–5000 символів)." })
    if (files.length > SUPPORT_MEDIA.maxFiles || files.reduce((sum, file) => sum + file.size, 0) > SUPPORT_MEDIA.maxTotalBytes) return json(400, { error: "Додайте не більше 5 файлів загальним розміром до 12 МБ." })
    if (files.length) {
      const attachments: SupportAttachment[] = []
      for (const file of files) {
        const error = supportFileError(file)
        if (error) return json(400, { error })
        const content = Buffer.from(await file.arrayBuffer()), detected = inspectSupportMedia(content, file.type)
        if (!detected) return json(400, { error: "Один із файлів не є підтримуваним фото, відео або аудіо. Приберіть його й спробуйте ще раз." })
        const stem = file.name.replace(/[\x00-\x1f\x7f/\\]/g, "_").replace(/\.[^.]*$/, "").slice(0, 100).trim() || "media"
        attachments.push({ filename: `${stem}.${detected.extension}`, content, contentType: detected.mime, contentDisposition: "attachment" })
      }
      data.attachments = attachments
    }
    if (!configured()) return json(503, { error: "Форма тимчасово недоступна. Напишіть через Telegram нижче; ваш текст залишається у формі." })
    const time = now()
    for (const [key, bucket] of buckets) if (bucket.expires <= time) buckets.delete(key)
    for (const [key, delivery] of deliveries) if (delivery.expires <= time) deliveries.delete(key)
    const key = hash(data.email + data.requestId)
    const digest = createHash("sha256").update(JSON.stringify({ ...data, attachments: undefined }))
    for (const attachment of data.attachments ?? []) digest.update(JSON.stringify([attachment.filename, attachment.contentType, attachment.content.length])).update(attachment.content)
    const fingerprint = digest.digest("hex")
    const previous = deliveries.get(key)
    if (previous && previous.fingerprint !== fingerprint) return json(409, { error: "Текст змінився. Повторіть надсилання з форми." })
    if (!previous) {
      const ip = request.headers.get("x-real-ip") ?? "unknown"
      const limits: [string, number][] = [["global", 60], ["ip:" + hash(ip), 5], ["email:" + hash(data.email), 3]]
      if (buckets.size > 5000 || deliveries.size > 2000 || limits.some(([id, limit]) => (buckets.get(id)?.count ?? 0) >= limit)) return json(429, { error: "Забагато звернень. Спробуйте за годину або напишіть у Telegram." })
      for (const [id] of limits) { const bucket = buckets.get(id); buckets.set(id, { count: (bucket?.count ?? 0) + 1, expires: bucket?.expires ?? time + 3600000 }) }
      deliveries.set(key, { fingerprint, expires: time + 3600000, result: Promise.resolve().then(async () => {
        if (!store) return send(data)
        const saved = await store(data)
        if (saved === "created") {
          const notified = await send(data).catch(() => false)
          if (!notified) console.error("support_notification_failed")
        }
        return true
      }).catch(() => false) })
    }
    if (!await deliveries.get(key)!.result) { deliveries.delete(key); return json(503, { error: "Не вдалося надіслати звернення. Спробуйте ще раз — ваш текст залишається у формі." }) }
    return json(200, { ok: true, reference: data.requestId.slice(0, 8).toUpperCase(), ticketId: data.requestId, token: createSupportToken(data.requestId, data.email, getSupportAccessKey()) })
  }
}

import { createHash } from "node:crypto"

export type SupportRequest = { email: string; name: string; subject: string; message: string; requestId: string }
const emailPattern = /^[^\s<>@,;:"()[\]\\\r\n]+@(?:[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?\.)+[a-z]{2,63}$/i
export function validSupportEmail(value: string) { return value.length <= 254 && emailPattern.test(value) }

export function createSupportEmail(input: SupportRequest, from: string, to: string) {
  return { from, to, replyTo: input.email,
    subject: `[Lumyn #${input.requestId.slice(0, 8).toUpperCase()}] ${input.subject}`,
    text: `Звернення до підтримки Lumyn\n\nІм’я: ${input.name || "Не вказано"}\nEmail для відповіді: ${input.email}\nТема: ${input.subject}\n\n${input.message}\n\nНатисніть «Відповісти», щоб написати користувачу.`,
    disableFileAccess: true, disableUrlAccess: true }
}

export function parseSupportRequest(value: unknown): SupportRequest | null {
  if (!value || typeof value !== "object") return null
  const input = value as Record<string, unknown>
  if (!["email", "subject", "message", "requestId"].every(key => typeof input[key] === "string") || (input.name !== undefined && typeof input.name !== "string")) return null
  const email = String(input.email).trim().toLowerCase(), name = String(input.name ?? "").trim(), subject = String(input.subject).trim(), message = String(input.message).trim(), requestId = String(input.requestId)
  if (!validSupportEmail(email) || name.length > 80 || subject.length < 3 || subject.length > 120 || /[\r\n\x00-\x1f\x7f]/.test(subject + name) || message.length < 10 || message.length > 5000 || /\x00/.test(message) || !/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i.test(requestId)) return null
  return { email, name, subject, message, requestId }
}

export function createSupportHandler({ send, configured, origin, now = Date.now }: {
  send: (request: SupportRequest) => Promise<boolean>; configured: () => boolean; origin: string; now?: () => number
}) {
  const buckets = new Map<string, { count: number; expires: number }>()
  const deliveries = new Map<string, { fingerprint: string; expires: number; result: Promise<boolean> }>()
  const hash = (value: string) => createHash("sha256").update(value).digest("hex")
  const json = (status: number, body: object) => Response.json(body, { status, headers: { "Cache-Control": "no-store", ...(status === 429 ? { "Retry-After": "3600" } : {}) } })
  return async (request: Request) => {
    if (request.headers.get("origin") !== origin || request.headers.get("sec-fetch-site") === "cross-site") return json(403, { error: "Надсилайте звернення зі сторінки контактів Lumyn." })
    if (!request.headers.get("content-type")?.startsWith("application/json")) return json(415, { error: "Непідтримуваний формат звернення." })
    let input: unknown
    try {
      const reader = request.body?.getReader()
      if (!reader) throw new Error("empty")
      const chunks: Uint8Array[] = []; let size = 0
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        size += value.length
        if (size > 16384) { await reader.cancel(); throw new Error("size") }
        chunks.push(value)
      }
      input = JSON.parse(Buffer.concat(chunks).toString("utf8"))
    } catch { return json(400, { error: "Не вдалося прочитати звернення. Перевірте текст і спробуйте ще раз." }) }
    if (input && typeof input === "object" && typeof (input as { company?: unknown }).company === "string" && (input as { company: string }).company) return json(200, { ok: true })
    const data = parseSupportRequest(input)
    if (!data) return json(400, { error: "Перевірте email, тему (3–120 символів) і повідомлення (10–5000 символів)." })
    if (!configured()) return json(503, { error: "Форма тимчасово недоступна. Напишіть через Telegram нижче; ваш текст залишається у формі." })
    const time = now()
    for (const [key, bucket] of buckets) if (bucket.expires <= time) buckets.delete(key)
    for (const [key, delivery] of deliveries) if (delivery.expires <= time) deliveries.delete(key)
    const key = hash(data.email + data.requestId), fingerprint = hash(JSON.stringify(data))
    const previous = deliveries.get(key)
    if (previous && previous.fingerprint !== fingerprint) return json(409, { error: "Текст змінився. Повторіть надсилання з форми." })
    if (!previous) {
      const ip = request.headers.get("x-real-ip") ?? "unknown"
      const limits: [string, number][] = [["global", 60], ["ip:" + hash(ip), 5], ["email:" + hash(data.email), 3]]
      if (buckets.size > 5000 || deliveries.size > 2000 || limits.some(([id, limit]) => (buckets.get(id)?.count ?? 0) >= limit)) return json(429, { error: "Забагато звернень. Спробуйте за годину або напишіть у Telegram." })
      for (const [id] of limits) { const bucket = buckets.get(id); buckets.set(id, { count: (bucket?.count ?? 0) + 1, expires: bucket?.expires ?? time + 3600000 }) }
      deliveries.set(key, { fingerprint, expires: time + 3600000, result: Promise.resolve().then(() => send(data)).catch(() => false) })
    }
    if (!await deliveries.get(key)!.result) { deliveries.delete(key); return json(503, { error: "Не вдалося надіслати звернення. Спробуйте ще раз — ваш текст залишається у формі." }) }
    return json(200, { ok: true, reference: data.requestId.slice(0, 8).toUpperCase() })
  }
}

import test from "node:test"
import assert from "node:assert/strict"
import { createSupportEmail, createSupportHandler, parseSupportRequest } from "../src/lib/support-request"
import type { SupportRequest } from "../src/lib/support-request"
import { SUPPORT_MEDIA } from "../src/lib/support-media"
import { getSupportAccessKey, verifySupportToken } from "../src/lib/support-access"
import nodemailer from "nodemailer"

const input = { email: "person@example.com", name: "Іван", subject: "Не працює відео", message: "Відео не завантажується після відкриття кліпів.", requestId: "12345678-1234-4123-8123-123456789abc" }
const request = (body: unknown, origin = "https://lumyn.test", ip = "127.0.0.1") => new Request("https://lumyn.test/api/support", { method: "POST", headers: { origin, "content-type": "application/json", "x-real-ip": ip }, body: JSON.stringify(body) })

test("support validates headers/size, rejects injection and never sends invalid or cross-origin content", async () => {
  let sent = 0
  const handler = createSupportHandler({ origin: "https://lumyn.test", configured: () => true, send: async () => { sent++; return true } })
  assert.equal((await handler(request(input, "https://other.test"))).status, 403)
  for (const body of [{ ...input, email: "a@example.com\r\nBcc:other@example.com" }, { ...input, subject: "Тема\nBcc: other@example.com" }, { ...input, message: "коротко" }, { ...input, requestId: "bad" }, { ...input, message: "x".repeat(17000) }]) assert.equal((await handler(request(body))).status, 400)
  assert.equal((await handler(request({ ...input, company: "bot" }))).status, 200)
  assert.equal(sent, 0)
  assert.equal(parseSupportRequest({ ...input, email: " Person@Example.com " })?.email, "person@example.com")
})

test("support deduplicates simultaneous/retried mail and rejects changed requests using an old identity", async () => {
  const payloads: unknown[] = []
  const handler = createSupportHandler({ origin: "https://lumyn.test", configured: () => true, send: async data => { payloads.push(data); return true } })
  const results = await Promise.all([handler(request(input)), handler(request(input))])
  assert.ok(results.every(result => result.status === 200))
  assert.equal(payloads.length, 1)
  assert.deepEqual(payloads[0], input)
  const mail = createSupportEmail(input, "Lumyn <hello@example.com>", "owner@example.com")
  assert.equal(mail.to, "owner@example.com")
  assert.equal(mail.replyTo, input.email)
  assert.match(mail.text, /Відео не завантажується/)
  assert.equal(mail.disableUrlAccess, true)
  assert.equal((await handler(request(input))).status, 200)
  assert.equal(payloads.length, 1)
  assert.equal((await handler(request({ ...input, message: "Інший текст звернення з тим самим ідентифікатором" }))).status, 409)
})

test("support limits mail per email and retries a failed provider without claiming success", async () => {
  let calls = 0, available = false, time = 0
  const handler = createSupportHandler({ origin: "https://lumyn.test", configured: () => true, now: () => time, send: async () => { calls++; return available } })
  assert.equal((await handler(request(input))).status, 503)
  available = true
  assert.equal((await handler(request(input))).status, 200)
  assert.equal(calls, 2)
  const next = { ...input, requestId: "22345678-1234-4123-8123-123456789abc" }
  assert.equal((await handler(request(next))).status, 200)
  const limited = await handler(request({ ...input, requestId: "32345678-1234-4123-8123-123456789abc" }))
  assert.equal(limited.status, 429)
  assert.equal(limited.headers.get("retry-after"), "3600")
  time = 3600001
  assert.equal((await handler(request(input))).status, 200)
  const disabled = createSupportHandler({ origin: "https://lumyn.test", configured: () => false, send: async () => { throw Error("must not send") } })
  assert.equal((await disabled(request(input))).status, 503)
})

const multipart = (files: File[]) => {
  const body = new FormData()
  for (const [name, value] of Object.entries(input)) body.set(name, value)
  for (const file of files) body.append("files", file)
  return new Request("https://lumyn.test/api/support", { method: "POST", headers: { origin: "https://lumyn.test", "x-real-ip": "127.0.0.1" }, body })
}
const pngBytes = new Uint8Array([137,80,78,71,13,10,26,10,1,2,3])

test("support sends multipart media as real MIME attachments and includes binary content in retry identity", async () => {
  const delivered: SupportRequest[] = []
  const handler = createSupportHandler({ origin: "https://lumyn.test", configured: () => true, send: async data => { delivered.push(data); return true } })
  const png = new File([pngBytes], "screen.png", { type: "text/html" })
  const video = new File([new Uint8Array([0,0,0,24,102,116,121,112,105,115,111,109,0,0,0,0,105,115,111,109,109,112,52,49])], "record.mp4", { type: "video/mp4" })
  const audio = new File(["RIFF0000WAVEdata"], "voice.wav", { type: "audio/wav" })
  assert.equal((await handler(multipart([png, video, audio]))).status, 200)
  assert.equal((await handler(multipart([png, video, audio]))).status, 200)
  assert.equal(delivered.length, 1)
  const attachment = delivered[0].attachments![0]
  assert.equal(attachment.contentType, "image/png", "declared MIME is replaced with the detected media type")
  assert.equal(attachment.filename, "screen.png")
  assert.deepEqual(attachment.content, Buffer.from(pngBytes))
  assert.deepEqual(delivered[0].attachments!.map(file => file.contentType), ["image/png", "video/mp4", "audio/wav"])
  const mail = createSupportEmail(delivered[0], "Lumyn <hello@example.com>", "owner@example.com")
  const output = await nodemailer.createTransport({ streamTransport: true, buffer: true, newline: "unix" }).sendMail(mail)
  const mime = output.message.toString()
  assert.match(mime, /Content-Type: image\/png/)
  assert.match(mime, /Content-Type: video\/mp4/)
  assert.match(mime, /Content-Type: audio\/wav/)
  assert.match(mime, /Content-Disposition: attachment; filename=screen.png/)
  assert.ok(mime.includes(Buffer.from(pngBytes).toString("base64")))
  assert.match(mime, /Reply-To: person@example.com/)
  const changed = pngBytes.slice(); changed[changed.length - 1] = 4
  assert.equal((await handler(multipart([new File([changed], "screen.png", { type: "image/png" }), video, audio]))).status, 409)
})

test("support rejects disguised files and media limits before sending; JSON cannot attach server paths", async () => {
  const delivered: SupportRequest[] = []
  const handler = createSupportHandler({ origin: "https://lumyn.test", configured: () => true, send: async data => { delivered.push(data); return true } })
  for (const files of [
    [new File(["<svg><script/></svg>"], "fake.png", { type: "image/png" })],
    [new File([pngBytes], "unsafe.svg", { type: "image/svg+xml" })],
    [new File([], "empty.jpg", { type: "image/jpeg" })],
    [new File([new Uint8Array(SUPPORT_MEDIA.maxFileBytes + 1)], "large.mp4", { type: "video/mp4" })],
    Array.from({ length: 6 }, (_, index) => new File([pngBytes], `screen-${index}.png`, { type: "image/png" })),
    [1, 2].map(index => new File([new Uint8Array(7 * 1024 * 1024)], `large-${index}.mp4`, { type: "video/mp4" })),
  ]) assert.equal((await handler(multipart(files))).status, 400)
  assert.equal(delivered.length, 0)
  assert.equal((await handler(request({ ...input, attachments: [{ path: "/etc/passwd" }] }))).status, 200)
  assert.equal(delivered[0].attachments, undefined)
})

test("support success returns a signed chat capability tied to the ticket and requester", async () => {
  const handler = createSupportHandler({ origin: "https://lumyn.test", configured: () => true, send: async () => true })
  const response = await handler(request(input))
  const body = await response.json() as { ticketId: string; token: string; reference: string }
  assert.equal(body.reference, input.requestId.slice(0, 8).toUpperCase())
  assert.equal(body.ticketId, input.requestId)
  assert.equal(verifySupportToken(body.token, input.requestId, input.email, getSupportAccessKey()), true)
  assert.equal(verifySupportToken(body.token, input.requestId, "other@example.com", getSupportAccessKey()), false)
  assert.equal(verifySupportToken(body.token, "22345678-1234-4123-8123-123456789abc", input.email, getSupportAccessKey()), false)
  assert.equal(verifySupportToken(body.token.replace(/.$/, body.token.endsWith("A") ? "B" : "A"), input.requestId, input.email, getSupportAccessKey()), false)
})

test("support email has Lumyn branding, useful links and safe HTML alongside a text alternative", async () => {
  const mail = createSupportEmail({ ...input, name: '<img src=x onerror="alert(1)">', subject: "Питання <про> Lumyn", message: '<script>alert(1)</script>\nДругий рядок & деталі' }, "Lumyn <hello@example.com>", "owner@example.com")
  assert.match(mail.html, /src="https:\/\/lumyn\.space\/icon-192\.png"/)
  assert.match(mail.html, /href="https:\/\/lumyn\.space\/updates"/)
  assert.match(mail.html, /href="https:\/\/lumyn\.space\/privacy"/)
  assert.match(mail.html, /Відповісти в Lumyn/)
  assert.ok(mail.html.includes(`/admin/support/${input.requestId}`))
  assert.match(mail.html, /mailto:person%40example\.com\?subject=Re/)
  assert.ok(mail.html.includes("&lt;script&gt;alert(1)&lt;/script&gt;<br>Другий рядок &amp; деталі"))
  assert.ok(!mail.html.includes("<script>") && !mail.html.includes("<img src=x"))
  assert.equal(mail.replyTo, input.email)
  assert.ok(mail.text.includes(input.email) && mail.text.includes("https://lumyn.space/contact"))
  const output = await nodemailer.createTransport({ streamTransport: true, buffer: true }).sendMail(mail)
  const mime = output.message.toString()
  assert.match(mime, /Content-Type: multipart\/alternative/)
  assert.match(mime, /Content-Type: text\/plain/)
  assert.match(mime, /Content-Type: text\/html/)
})

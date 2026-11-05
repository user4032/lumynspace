import test from "node:test"
import assert from "node:assert/strict"
import { createSupportEmail, createSupportHandler, parseSupportRequest } from "../src/lib/support-request"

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

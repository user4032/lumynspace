import test from "node:test"
import assert from "node:assert/strict"
import { createSupportReplyPayload, createSupportUserReplyNotification, sendSupportReplyMail, sendSupportUserReplyMail, supportReplyRetryAllowed } from "../src/lib/support-reply"
import { createSupportHandler } from "../src/lib/support-request"

const id = "12345678-1234-4123-8123-123456789abc"
const ticket = { id, email: "requester@example.com", subject: "Потрібна допомога <img src=x>", message: "Опис <script>injection</script>" }
const threadUrl = `https://lumyn.space/support/${id}?t=token.value`

test("support replies use the stored requester, branded safe HTML and the exact same idempotent provider payload on retry", async () => {
  const payload = createSupportReplyPayload(ticket, "Вітаю!\nСпробуйте ще раз. <script>alert(1)</script>", "Lumyn <hello@lumyn.space>", "support@example.com", "https://lumyn.space", threadUrl)
  assert.deepEqual(payload.to, [ticket.email])
  assert.equal(payload.reply_to, "support@example.com")
  assert.ok(payload.html.includes('https://lumyn.space/icon-192.png'))
  assert.ok(payload.html.includes("Відповідь команди Lumyn"))
  assert.ok(payload.html.includes('href="https://lumyn.space/privacy"'))
  assert.ok(payload.html.includes(`href="${threadUrl}"`))
  assert.ok(payload.html.includes("Відповісти в чаті підтримки"))
  assert.ok(!payload.html.includes("Відкрити Lumyn ↗"))
  assert.ok(payload.text.includes(`Відповісти в чаті: ${threadUrl}`))
  assert.ok(payload.html.includes("Вітаю!<br>Спробуйте ще раз."))
  assert.ok(!payload.html.includes("<script>") && !payload.html.includes("<img src=x>"))
  assert.ok(payload.html.includes("&lt;script&gt;"))
  assert.ok(payload.text.includes(ticket.message) && payload.text.includes("Спробуйте ще раз."))
  const calls: RequestInit[] = []
  const fakeFetch: typeof fetch = async (url, options) => {
    assert.equal(url,"https://api.resend.com/emails")
    calls.push(options!)
    return Response.json({ id: "provider-email-id" })
  }
  assert.equal(await sendSupportReplyMail(payload,id,"fake-key",fakeFetch),"provider-email-id")
  assert.equal(await sendSupportReplyMail(payload,id,"fake-key",fakeFetch),"provider-email-id")
  assert.equal(calls[0].body,calls[1].body)
  assert.deepEqual(calls[0].headers,calls[1].headers)
  assert.equal((calls[0].headers as Record<string,string>)["Idempotency-Key"],`support-reply/${id}`)
  for (const status of [401,409,429,500]) assert.equal(await sendSupportReplyMail(payload,id,"fake",async () => new Response(null,{status})),null)
  assert.equal(await sendSupportReplyMail(payload,id,"fake",async () => { throw Error("Network lost") }),null)
  const now = Date.now()
  assert.equal(supportReplyRetryAllowed(new Date(now-22*3600000).toISOString(),now),true)
  assert.equal(supportReplyRetryAllowed(new Date(now-24*3600000).toISOString(),now),false)
  assert.equal(supportReplyRetryAllowed("bad",now),false)
})

test("support reports success only after durable storage and deduplicates across handler restarts; notification failure does not discard the ticket", async () => {
  const input = { email: ticket.email, name: "Людина", subject: "Не працює відео", message: "Докладний опис проблеми з відео.", requestId:id }
  const saved = new Map<string, string>()
  let notifications = 0, storageAvailable = false
  const store = async (value: typeof input): Promise<"created"|"existing"> => {
    if (!storageAvailable) throw Error("Database unavailable")
    if (saved.has(value.requestId)) return "existing"
    saved.set(value.requestId, value.message)
    return "created"
  }
  const handler = () => createSupportHandler({ origin:"https://lumyn.test",configured:()=>true,store,send:async()=>{ notifications++; return false } })
  const request = () => new Request("https://lumyn.test/api/support", { method:"POST",headers:{origin:"https://lumyn.test","content-type":"application/json"},body:JSON.stringify(input) })
  assert.equal((await handler()(request())).status,503)
  assert.equal(notifications,0)
  storageAvailable = true
  assert.equal((await handler()(request())).status,200)
  assert.equal((await handler()(request())).status,200)
  assert.equal(saved.size,1)
  assert.equal(notifications,1)
})

test("user chat replies notify admins with a branded email and a separate idempotency key", async () => {
  const payload = createSupportUserReplyNotification(ticket, "Додам ще деталі <script>bad()</script>", "Lumyn <hello@lumyn.space>", "support@lumyn.space", `https://lumyn.space/admin/support/${id}`)
  assert.deepEqual(payload.to, ["support@lumyn.space"])
  assert.equal(payload.reply_to, ticket.email)
  assert.ok(payload.html.includes("Користувач написав у чаті звернення"))
  assert.ok(payload.html.includes(`/admin/support/${id}`))
  assert.ok(!payload.html.includes("<script>"))
  assert.ok(payload.text.includes("Додам ще деталі"))
  const calls: RequestInit[] = []
  const fakeFetch: typeof fetch = async (_url, options) => { calls.push(options!); return Response.json({ id: "notification-id" }) }
  assert.equal(await sendSupportUserReplyMail(payload, id, "fake-key", fakeFetch), "notification-id")
  assert.equal((calls[0].headers as Record<string, string>)["Idempotency-Key"], `support-user-reply/${id}`)
  assert.equal(JSON.parse(String(calls[0].body)).reply_to, ticket.email)
})

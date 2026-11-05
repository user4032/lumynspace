import test from "node:test"
import assert from "node:assert/strict"
import { validateSupportFields } from "../src/lib/support-validation"
import { parseSupportRequest } from "../src/lib/support-request"

test("support field validation reports email/subject/message errors consistently with the server", () => {
  const valid = { email: "person@example.com", name: "Іван", subject: "Потрібна допомога", message: "Не працює завантаження відео." }
  assert.deepEqual(validateSupportFields(valid), {})
  assert.deepEqual(Object.keys(validateSupportFields({ ...valid, email: "", subject: "", message: "" })), ["email", "subject", "message"])
  for (const bad of [{ ...valid, email: "person@" }, { ...valid, subject: "ab" }, { ...valid, message: "short" }, { ...valid, name: "Name\r\nBcc: bad@example.com" }]) {
    assert.ok(Object.keys(validateSupportFields(bad)).length)
    assert.equal(parseSupportRequest({ ...bad, requestId: "12345678-1234-4123-8123-123456789abc" }), null)
  }
  assert.match(validateSupportFields({ ...valid, email: "person@" }).email!, /повну email-адресу/)
})

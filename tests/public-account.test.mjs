import test from "node:test"
import assert from "node:assert/strict"
import { observePublicAccount } from "../src/lib/public-account.ts"

test("public account updates on real auth sessions and ignores late profile responses after account switch/logout", async () => {
  let notify, unsubscribed = false
  const pending = new Map(), states = []
  const client = {
    auth: { onAuthStateChange: callback => { notify = callback; return { data: { subscription: { unsubscribe: () => { unsubscribed = true } } } } } },
    from: () => ({ select: () => ({ eq: (_column, id) => ({ maybeSingle: () => new Promise(resolve => pending.set(id, resolve)) }) }) }),
  }
  const stop = observePublicAccount(client, state => states.push(state))
  const session = (id, anonymous = false) => ({ user: { id, email: id + "@example.com", created_at: "2026-01-01", is_anonymous: anonymous } })
  notify("INITIAL_SESSION", null)
  assert.equal(states.at(-1).status, "guest")
  notify("SIGNED_IN", session("anon", true))
  assert.equal(states.at(-1).status, "guest")
  notify("SIGNED_IN", session("one"))
  assert.equal(states.at(-1).status, "signed-in")
  await new Promise(resolve => setTimeout(resolve, 5))
  notify("SIGNED_IN", session("two"))
  await new Promise(resolve => setTimeout(resolve, 5))
  pending.get("two")({ data: { id: "two", username: "builder", display_name: "Builder", created_at: "2026-01-01" } })
  await Promise.resolve(); await Promise.resolve()
  assert.equal(states.at(-1).user.username, "builder")
  notify("SIGNED_OUT", null)
  pending.get("one")({ data: { id: "one", username: "old", created_at: "2026-01-01" } })
  await Promise.resolve(); await Promise.resolve()
  assert.equal(states.at(-1).status, "guest")
  assert.equal(states.at(-1).user, null)
  stop()
  assert.equal(unsubscribed, true)
  const count = states.length
  notify("SIGNED_IN", session("three"))
  assert.equal(states.length, count)
})

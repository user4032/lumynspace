import assert from "node:assert/strict"
import test from "node:test"
import { createPresenceStore } from "../src/lib/presence-store"

test("presence stays online while any device remains connected", () => {
  const store = createPresenceStore()
  store.sync({ alice: [{ presence_ref: "phone" }, { presence_ref: "pc" }] })
  assert.equal(store.isOnline("alice"), true)
  store.sync({ alice: [{ presence_ref: "phone" }] })
  assert.equal(store.isOnline("alice"), true)
  store.sync({ alice: [] })
  assert.equal(store.isOnline("alice"), false)
})

test("presence clears disconnected accounts and notifies only for status changes", () => {
  const store = createPresenceStore()
  let updates = 0
  const unsubscribe = store.subscribe(() => updates++)
  store.sync({ alice: [{}], bob: [{}] })
  store.sync({ alice: [{ presence_ref: "new-device" }], bob: [{}] })
  assert.equal(updates, 1)
  store.sync({ bob: [{}] })
  assert.equal(store.isOnline("alice"), false)
  assert.equal(store.isOnline("bob"), true)
  store.sync({})
  assert.equal(store.isOnline("bob"), false)
  assert.equal(updates, 3)
  unsubscribe()
  store.sync({ alice: [{}] })
  assert.equal(updates, 3)
})

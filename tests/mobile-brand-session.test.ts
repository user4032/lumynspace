import test from "node:test"
import assert from "node:assert/strict"
import { claimMobileBrandIntro } from "../src/lib/mobile-brand-session"

test("the mobile brand introduction is claimed once per tab session, including a remount or reload", () => {
  const values = new Map<string, string>()
  const storage = { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value) } }
  assert.equal(claimMobileBrandIntro(storage), true)
  assert.equal(claimMobileBrandIntro(storage), false)
  assert.equal(claimMobileBrandIntro({ ...storage }), false)
  const fresh = new Map<string, string>()
  assert.equal(claimMobileBrandIntro({ getItem: key => fresh.get(key) ?? null, setItem: (key, value) => { fresh.set(key, value) } }), true)
})

test("unavailable session storage keeps the static brand without errors or repeated intros", () => {
  assert.equal(claimMobileBrandIntro({ getItem: () => { throw Error("blocked") }, setItem: () => {} }), false)
  assert.equal(claimMobileBrandIntro({ getItem: () => null, setItem: () => { throw Error("blocked") } }), false)
})

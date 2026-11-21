import test from "node:test"
import assert from "node:assert/strict"
import { clearSubmittedPrefix } from "../src/lib/chat-composer"

test("confirmed sends consume only the submitted prefix while preserving typing during the request", () => {
  assert.equal(clearSubmittedPrefix("Перше", "Перше"), "")
  assert.equal(clearSubmittedPrefix("ПершеДруге повідомлення", "Перше"), "Друге повідомлення")
  assert.equal(clearSubmittedPrefix("Перше\nНаступний рядок", "Перше"), "\nНаступний рядок")
  assert.equal(clearSubmittedPrefix("Вже інший текст", "Перше"), "Вже інший текст")
  assert.equal(clearSubmittedPrefix("Новий підпис", ""), "Новий підпис")
})

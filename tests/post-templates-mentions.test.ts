import test from "node:test"
import assert from "node:assert/strict"
import { applyPostTemplate, readPostTemplates } from "../src/lib/post-templates"
import { mentionAt } from "../src/lib/chat-mentions"

test("templates preserve draft text, enforce the post limit and ignore invalid stored values", () => {
  assert.equal(applyPostTemplate("Вступ\n{text}\nДалі", "Мій $& текст"), "Вступ\nМій $& текст\nДалі")
  assert.equal(applyPostTemplate("Вступ", "Мій текст"), "Вступ\n\nМій текст")
  assert.throws(() => applyPostTemplate("a".repeat(2000), "b"), /2000/)
  assert.deepEqual(readPostTemplates("{invalid}"), [])
  assert.deepEqual(readPostTemplates('[{"id":"x","name":12,"body":"text"}]'), [])
  assert.equal(readPostTemplates(JSON.stringify(Array.from({length:10}, (_,n) => ({id:String(n),name:"Назва",body:"{text}"})))).length,8)
})
test("group mentions follow the caret without matching email addresses or previous text", () => {
  assert.deepEqual(mentionAt("Привіт @an решта", 10), { start:7,end:10,query:"an" })
  assert.deepEqual(mentionAt("@",1),{start:0,end:1,query:""})
  assert.equal(mentionAt("mail@example.com",16),null)
  assert.equal(mentionAt("@anna текст",11),null)
})

import test from "node:test"
import assert from "node:assert/strict"
import {messageTextSummary,splitMessageText} from "../src/lib/message-text"
import {textForEmbeds} from "../src/lib/article-markdown"
import {firstProfileUrl} from "../src/lib/link-embeds"

test("formatted message previews hide spoilers and literal URLs never create media/profile embeds",()=>{
  assert.equal(messageTextSummary("**Привіт** ||таємниця||"),"Привіт [прихований текст]")
  const profile="https://lumyn.space/builder"
  for(const text of [`||${profile}||`,`\`${profile}\``,`\`\`${profile} \`literal\`\`\``])assert.equal(firstProfileUrl(textForEmbeds(text)),null)
  assert.equal(firstProfileUrl(textForEmbeds(profile)),profile)
  const image="https://project.supabase.co/storage/v1/object/public/post-media/photo.png"
  assert.deepEqual(splitMessageText("Фото\n"+image),{text:"Фото",images:[image]})
  assert.equal(splitMessageText(`||${image}||`).images.length,0)
  assert.equal(splitMessageText(`\`${image}\``).images.length,0)
  assert.equal(splitMessageText(`[Фото](${image})`).images.length,0)
  const mixed=splitMessageText(`||${image}||\n${image}`)
  assert.deepEqual(mixed.images,[image]);assert.equal(mixed.text,`||${image}||`)
})

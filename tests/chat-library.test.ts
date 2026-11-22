import test from "node:test"
import assert from "node:assert/strict"
import { libraryItems } from "../src/lib/chat-library"
import type { Message } from "../src/types"

test("chat library separates attachment types, uses literal search and excludes hidden/code links and credentials", () => {
  const rows: Message[] = [{id:"m",senderId:"u",createdAt:"2026-11-22T12:00:00Z",content:"https://example.com/page `https://code.invalid` ||https://hidden.invalid|| https://user:password@private.invalid",attachments:[{kind:"image",mime:"image/jpeg",name:"100%.jpg",path:"photo",size:10},{kind:"file",mime:"video/mp4",name:"clip.mp4",path:"video",size:20},{kind:"audio",mime:"audio/webm",name:"voice.webm",path:"voice",size:30}]}]
  assert.deepEqual(libraryItems(rows,"links").map(item => item.url),["https://example.com/page"])
  assert.equal(libraryItems(rows,"photos","100%").length,1)
  assert.equal(libraryItems(rows,"photos","100X").length,0)
  assert.equal(libraryItems(rows,"videos")[0].attachment?.path,"video")
  assert.equal(libraryItems(rows,"files")[0].attachment?.path,"voice")
  assert.equal(libraryItems([{...rows[0],attachments:[null,{kind:"image",mime:null}] as never}],"photos").length,0)
})

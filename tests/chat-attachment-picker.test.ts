import test from "node:test"
import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import {
  CHAT_ATTACHMENT_LIMIT,
  CHAT_FILE_MAX_BYTES,
  chatPreviewKind,
  collectChatFiles,
} from "../src/lib/chat-attachment-picker"

const file = (name: string, size = 12, type = "image/png") => ({ name, size, type }) as File

test("chat attachments accept media and files up to ten items with a 25MB cap", () => {
  const rejected: string[] = []
  let id = 0
  const files = [
    file("one.png"),
    file("huge.zip", CHAT_FILE_MAX_BYTES + 1, "application/zip"),
    file("_two", 8, ""),
    ...Array.from({ length: 12 }, (_, index) => file(`extra-${index}.jpg`)),
  ]
  const result = collectChatFiles(files, 2, name => rejected.push(name), () => `id-${++id}`)
  assert.equal(result.length, CHAT_ATTACHMENT_LIMIT - 2, "only the remaining slots are filled")
  assert.deepEqual(rejected, ["huge.zip"], "oversized files are reported")
  assert.equal(result[0]?.name, "one.png", "valid files keep their order")
  assert.equal(result[0]?.id, "id-1", "each draft file gets an id")
  assert.equal(result[1]?.type, "application/octet-stream", "files without a MIME type stay attachable")
  assert.deepEqual(collectChatFiles([file("late.png")], CHAT_ATTACHMENT_LIMIT, () => {}), [], "a full draft rejects more files")
})

test("chat attachment previews distinguish images, video, audio and files", () => {
  assert.equal(chatPreviewKind("image/png"), "image")
  assert.equal(chatPreviewKind("video/mp4"), "video")
  assert.equal(chatPreviewKind("audio/webm"), "audio")
  assert.equal(chatPreviewKind("application/pdf"), "file")
  assert.equal(chatPreviewKind(""), "file")
})

test("chat composer accepts paste and drop and shows local thumbnails", async () => {
  const [thread, css] = await Promise.all([
    readFile(new URL("../src/components/chat/chat-thread.tsx", import.meta.url), "utf8"),
    readFile(new URL("../src/app/chat-media.css", import.meta.url), "utf8"),
  ])
  assert.match(thread, /window\.addEventListener\("paste", onPaste\)/)
  assert.match(thread, /items\[index\]\.kind !== "file"/)
  assert.match(thread, /onDrop=\{\(e\) =>[\s\S]*e\.dataTransfer\.files/)
  assert.match(thread, /data-dragging=\{dragging \|\| undefined\}/)
  assert.match(thread, /localUrls\[file\.id\]/)
  assert.match(thread, /chatPreviewKind\(file\.type\)/)
  assert.match(css, /\[data-chat-compose-shell\]\[data-dragging\]/)
  assert.match(css, /\.chat-attachment-preview img,\s*\.chat-attachment-preview video/)
})

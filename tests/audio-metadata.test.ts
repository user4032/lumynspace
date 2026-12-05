import assert from "node:assert/strict"
import test from "node:test"
import { readAudioMetadata } from "../src/lib/audio-metadata"
import { audioMime, audioUploadBody } from "../src/lib/audio-media"

test("M4A uploads normalize the actual multipart file MIME and preserve bytes", async () => {
  for (const type of ["audio/x-m4a", "application/octet-stream", ""]) {
    const file = new File([new Uint8Array([0, 0, 0, 20, 102, 116, 121, 112])], "song.m4a", { type })
    const mime = audioMime(file.type, file.name)!
    const body = audioUploadBody(file, mime)
    const form = new FormData()
    form.append("file", body)
    const uploaded = form.get("file") as File
    assert.equal(uploaded.type, "audio/mp4")
    assert.deepEqual(await uploaded.arrayBuffer(), await file.arrayBuffer())
  }
})

test("embedded ID3 artwork and title are extracted from the audio itself", async () => {
  const frame = (id: string, data: Buffer) => {
    const header = Buffer.alloc(10)
    header.write(id)
    header.writeUInt32BE(data.length, 4)
    return Buffer.concat([header, data])
  }
  const picture = Buffer.from("89504e470d0a1a0a", "hex")
  const frames = Buffer.concat([
    frame("TIT2", Buffer.concat([Buffer.from([3]), Buffer.from("Embedded title")])),
    frame("TPE1", Buffer.concat([Buffer.from([3]), Buffer.from("Embedded artist")])),
    frame("APIC", Buffer.concat([Buffer.from([0]), Buffer.from("image/png\0"), Buffer.from([3, 0]), picture])),
  ])
  const header = Buffer.from([73, 68, 51, 3, 0, 0, 0, 0, (frames.length >> 7) & 127, frames.length & 127])
  const result = await readAudioMetadata(new File([Buffer.concat([header, frames])], "fallback.mp3", { type: "audio/mpeg" }))
  assert.equal(result.title, "Embedded title")
  assert.equal(result.artist, "Embedded artist")
  assert.equal(result.cover?.type, "image/png")
  assert.deepEqual(Buffer.from(await result.cover!.arrayBuffer()), picture)
})

test("invalid audio tags retain a usable filename and no artwork", async () => {
  const result = await readAudioMetadata(new File(["broken tags"], "My song.m4a", { type: "audio/mp4" }))
  assert.equal(result.title, "My song")
  assert.equal(result.cover, undefined)
})

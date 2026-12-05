import { audioMime } from "@/lib/audio-media"
import { gifMime } from "@/lib/gif-media"
import type { OutboxFile } from "@/lib/chat-outbox"

export const CHAT_ATTACHMENT_LIMIT = 10
export const CHAT_FILE_MAX_BYTES = 25 * 1024 * 1024

export type ChatPreviewKind = "image" | "video" | "audio" | "file"

export function chatPreviewKind(type: string): ChatPreviewKind {
  if (type.startsWith("image/")) return "image"
  if (type.startsWith("video/")) return "video"
  if (type.startsWith("audio/")) return "audio"
  return "file"
}

export function collectChatFiles(
  incoming: readonly File[],
  currentCount: number,
  onRejected: (name: string) => void = () => {},
  makeId: () => string = () => crypto.randomUUID()
): OutboxFile[] {
  const room = Math.max(0, CHAT_ATTACHMENT_LIMIT - currentCount)
  const accepted = incoming.filter(file => {
    if (file.size > CHAT_FILE_MAX_BYTES) {
      onRejected(file.name)
      return false
    }
    return true
  })
  return accepted.slice(0, room).map(file => ({
    id: makeId(),
    blob: file,
    name: file.name,
    type: gifMime(file.type, file.name) || audioMime(file.type, file.name) || file.type || "application/octet-stream",
  }))
}

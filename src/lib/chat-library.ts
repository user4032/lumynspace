import type { ChatAttachment, Message } from "@/types"
import { textForEmbeds, articlePlainText } from "./article-markdown"
import { splitMessageText } from "./message-text"
export type LibraryKind = "photos" | "videos" | "files" | "links"
export type LibraryItem = { id: string; messageId: string; createdAt: string; name: string; caption: string; url?: string; attachment?: ChatAttachment }
export function libraryItems(messages: Message[], kind: LibraryKind, query = ""): LibraryItem[] {
  const q = query.trim().toLowerCase()
  return messages.flatMap(message => {
    const split = splitMessageText(message.content), caption = articlePlainText(split.text)
    const base = { messageId: message.id, createdAt: message.createdAt, caption }
    const items: LibraryItem[] = (message.attachments ?? []).filter(a => a && typeof a.mime === "string" && typeof a.path === "string" && typeof a.name === "string" && a.kind !== "story" && (kind === "photos" ? a.kind === "image" || a.mime.startsWith("image/") : kind === "videos" ? a.mime.startsWith("video/") : kind === "files" ? !a.mime.startsWith("image/") && !a.mime.startsWith("video/") : false)).map((attachment, i) => ({ ...base, id: `${message.id}:file:${i}`, name: attachment.name, attachment }))
    if (kind === "photos") for (const [i, url] of split.images.entries()) items.push({ ...base, id: `${message.id}:legacy:${i}`, name: "Фото", url })
    if (kind === "links") for (const match of textForEmbeds(split.text).matchAll(/https?:\/\/[^\s<>]+/gi)) {
      try { const url = new URL(match[0].replace(/[),.!?;]+$/g, "")); if (!url.username && !url.password) items.push({ ...base, id: `${message.id}:link:${match.index}`, name: url.hostname, url: url.href }) } catch {}
    }
    return items.filter(item => !q || `${caption} ${item.name} ${item.url ?? ""}`.toLowerCase().includes(q))
  })
}

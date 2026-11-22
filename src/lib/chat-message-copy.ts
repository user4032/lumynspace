import "server-only"
import type { SupabaseClient } from "@supabase/supabase-js"
import type { Database } from "@/types/database"
import type { ChatAttachment, Message } from "@/types"
import type { ToolResult } from "./chat-message-tools"
import { splitMessageText } from "./message-text"
import { SUPABASE_URL } from "./env"
import { validPostMediaPath } from "./media-path"

export async function copyChatMessage(client: SupabaseClient<Database>, message: Message, source: { conversationId: string; senderId: string }, target: { conversationId: string; ownerId: string }, key: string, kind: "saved" | "forward"): Promise<ToolResult<{ content: string; attachments: ChatAttachment[] }>> {
  const legacy = splitMessageText(message.content).images.flatMap(value => {
    try {
      const url = new URL(value), project = new URL(SUPABASE_URL), prefix = "/storage/v1/object/public/post-media/", parts = decodeURIComponent(url.pathname.slice(prefix.length)).split("/")
      return url.origin === project.origin && url.pathname.startsWith(prefix) && validPostMediaPath(parts) && parts[0] === source.senderId ? [{ value, path: parts.join("/"), name: parts[1] }] : []
    } catch { return [] }
  })
  if ((message.attachments?.length ?? 0) + legacy.length > 10) return { ok: false, error: "У повідомленні більше 10 вкладень" }
  const duplicate = (error: { message: string; statusCode?: string }) => String(error.statusCode) === "409" || /^(?:The )?resource already exists$/i.test(error.message)
  const attachments: ChatAttachment[] = []
  for (const [index, attachment] of (message.attachments ?? []).entries()) {
    if (attachment?.kind === "story") { attachments.push(attachment); continue }
    if (!attachment || !["image", "audio", "file"].includes(attachment.kind) || typeof attachment.path !== "string" || !attachment.path.startsWith(`${source.conversationId}/${source.senderId}/`) || attachment.path.includes("..")) return { ok: false, error: "Вкладення більше недоступне" }
    const path = `${target.conversationId}/${target.ownerId}/${kind}-${key}-${index}-${attachment.path.split("/").at(-1)}`
    const copied = await client.storage.from("chat-files").copy(attachment.path, path)
    if (copied.error && !duplicate(copied.error)) return { ok: false, error: "Не вдалося скопіювати вкладення. Спробуйте ще раз" }
    attachments.push({ ...attachment, path })
  }
  let content = message.content
  for (const [index, file] of legacy.entries()) {
    const path = `${target.conversationId}/${target.ownerId}/${kind}-legacy-${key}-${index}-${file.name}`
    const copied = await client.storage.from("post-media").copy(file.path, path, { destinationBucket: "chat-files" })
    if (copied.error && !duplicate(copied.error)) return { ok: false, error: "Не вдалося скопіювати фото. Перевірте доступ до оригіналу" }
    const extension = file.name.split(".").at(-1)?.toLowerCase()
    attachments.push({ kind: "image", path, name: file.name, size: 0, mime: extension === "jpg" || extension === "jpeg" ? "image/jpeg" : `image/${extension}` })
    content = content.replace(file.value, "").trim()
  }
  return { ok: true, data: { content, attachments } }
}

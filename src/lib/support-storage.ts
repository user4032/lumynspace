import "server-only"
import { createHash } from "node:crypto"
import { getSupabaseAdminClient } from "@/lib/supabase/admin"
import type { SupportRequest } from "./support-request"
import type { SupportFile } from "./support-inbox"

export async function storeSupportRequest(input: SupportRequest): Promise<"created" | "existing"> {
  const client = getSupabaseAdminClient()
  if (!client) throw new Error("support_storage_unavailable")
  const digest = createHash("sha256").update(JSON.stringify({ ...input, attachments: undefined }))
  for (const file of input.attachments ?? []) digest.update(JSON.stringify([file.filename, file.contentType, file.content.length])).update(file.content)
  const fingerprint = digest.digest("hex")
  const files: SupportFile[] = (input.attachments ?? []).map((file, index) => ({ path: `${input.requestId}/${index}.${file.filename.split(".").at(-1)}`, filename: file.filename, mime: file.contentType, size: file.content.length }))
  const { error: insertError } = await client.from("support_tickets").insert({ id: input.requestId, fingerprint, email: input.email, name: input.name, subject: input.subject, message: input.message, attachments: files })
  if (insertError && insertError.code !== "23505") throw new Error("support_storage_unavailable")
  const { data: ticket, error } = await client.from("support_tickets").select("fingerprint,ready").eq("id", input.requestId).single()
  if (error || !ticket || ticket.fingerprint !== fingerprint) throw new Error("support_request_conflict")
  if (ticket.ready) return "existing"
  for (const [index, file] of (input.attachments ?? []).entries()) {
    const { error: uploadError } = await client.storage.from("support-media").upload(files[index].path, file.content, { contentType: file.contentType, upsert: true })
    if (uploadError) throw new Error("support_attachment_unavailable")
  }
  const { data, error: finishError } = await client.from("support_tickets").update({ ready: true }).eq("id", input.requestId).eq("ready", false).select("id")
  if (finishError) throw new Error("support_storage_unavailable")
  return data?.length ? "created" : "existing"
}

"use client"

import { useId, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import type { Conversation } from "@/types"
import { getSupabaseBrowserClient } from "@/lib/supabase/client"
import { IMAGE_ACCEPT, uploadImage } from "@/lib/storage"
import { UserAvatar } from "@/components/user-avatar"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"

export function EditGroupDialog({ conversation, onClose }: { conversation: Conversation; onClose: () => void }) {
  const group = conversation.group!
  const id = useId()
  const [title, setTitle] = useState(group.title)
  const [description, setDescription] = useState(group.description ?? "")
  const [avatar, setAvatar] = useState(group.avatarUrl ?? null)
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)
  const router = useRouter()
  const upload = async (file: File) => {
    if (lock.current) return
    lock.current = true; setBusy(true)
    try { const result = await uploadImage("avatars", file); if (result.ok) setAvatar(result.url); else toast.error(result.error) }
    catch { toast.error("Не вдалося завантажити фото") }
    finally { lock.current = false; setBusy(false) }
  }
  const save = async () => {
    const client = getSupabaseBrowserClient()
    if (!client || lock.current || !title.trim()) return
    lock.current = true; setBusy(true)
    try {
      const result = await client.rpc("update_chat_group" as never, { p_conversation: conversation.id, p_title: title.trim(), p_description: description.trim(), p_avatar: avatar } as never)
      if (result.error) { toast.error("Не вдалося зберегти групу. Перевірте права та з’єднання"); return }
      router.refresh(); onClose(); toast.success("Групу оновлено")
    } catch { toast.error("Не вдалося зберегти групу") }
    finally { lock.current = false; setBusy(false) }
  }
  return <Dialog open onOpenChange={open => { if (!open && !busy) onClose() }}><DialogContent><DialogHeader><DialogTitle>Редагувати групу</DialogTitle><DialogDescription>Назву, фото та опис бачитимуть усі учасники.</DialogDescription></DialogHeader><fieldset disabled={busy} className="space-y-4">
    <div className="flex items-center gap-3"><UserAvatar user={{ username: title || "group", name: title, avatarUrl: avatar }} size="lg"/><label className="cursor-pointer rounded-lg bg-muted px-3 py-2 text-sm">Змінити фото<input type="file" accept={IMAGE_ACCEPT} disabled={busy} className="sr-only" onChange={event => { const file = event.target.files?.[0]; if (file) void upload(file); event.target.value = "" }}/></label>{avatar && <button type="button" className="text-xs text-muted-foreground hover:underline" onClick={() => setAvatar(null)}>Прибрати</button>}</div>
    <label className="block space-y-1.5 text-sm"><span>Назва</span><input maxLength={80} value={title} onChange={event => setTitle(event.target.value)} className="w-full rounded-lg border bg-background px-3 py-2"/></label>
    <div className="space-y-1.5 text-sm"><label htmlFor={`${id}-description`}>Опис</label><textarea id={`${id}-description`} maxLength={1000} rows={4} value={description} onChange={event => setDescription(event.target.value)} className="w-full resize-y rounded-lg border bg-background px-3 py-2 [overflow-wrap:anywhere]"/></div>
    </fieldset><DialogFooter><Button type="button" disabled={busy || !title.trim()} onClick={() => void save()}>{busy ? "Збереження…" : "Зберегти"}</Button></DialogFooter></DialogContent></Dialog>
}

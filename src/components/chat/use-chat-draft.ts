"use client"

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type SetStateAction } from "react"
import { toast } from "sonner"
import { CHAT_DRAFT_CHANGED, chatDraftGeneration, chatDraftScope, emptyChatDraft, readChatDraft, readChatDraftHint, writeChatDraft, writeChatDraftHint, type ChatDraft } from "@/lib/chat-drafts"
import { getSupabaseBrowserClient } from "@/lib/supabase/client"
import type { Conversation, Message } from "@/types"
import type { OutboxFile } from "@/lib/chat-outbox"

export function useChatDraft(owner: string, conversation: Conversation) {
  const scope = chatDraftScope(conversation)
  const [draft, setDraft] = useState(emptyChatDraft)
  const [ready, setReady] = useState(false)
  const current = useRef(draft), initialized = useRef(false), pending = useRef<((value: ChatDraft) => ChatDraft)[]>([])
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const warned = useRef(false)
  const generation = useRef(chatDraftGeneration(owner))
  const persist = useCallback((next: ChatDraft, immediate = false) => {
    if (generation.current !== chatDraftGeneration(owner)) return
    const hintSaved = writeChatDraftHint(owner, scope, next)
    clearTimeout(timer.current)
    const save = () => { void writeChatDraft(owner, scope, next).catch(() => { if (!warned.current && (next.files.length || !hintSaved)) { warned.current = true; toast.error("Не вдалося зберегти чернетку на пристрої") } }) }
    if (immediate) save(); else timer.current = setTimeout(save, 200)
  }, [owner, scope])
  useEffect(() => {
    let active = true
    void readChatDraft(owner, scope).then(saved => {
      if (!active || generation.current !== chatDraftGeneration(owner)) return
      const hint = readChatDraftHint(owner, scope)
      if (hint?.fileIds.some(id => !saved.files.some(file => file.id === id))) toast.error("Частину вкладень не вдалося відновити. Додайте їх ще раз")
      const next = pending.current.reduce((value, update) => update(value), saved)
      pending.current = []; current.current = next; initialized.current = true; setDraft(next); setReady(true)
      if (next !== saved) persist(next, true)
    })
    const flush = () => { if (initialized.current) persist(current.current, true) }
    const auth = getSupabaseBrowserClient()?.auth.onAuthStateChange((event, session) => { if (event === "SIGNED_OUT" || session && session.user.id !== owner) { active = false; initialized.current = false; clearTimeout(timer.current) } })
    window.addEventListener("pagehide", flush)
    return () => { active = false; clearTimeout(timer.current); auth?.data.subscription.unsubscribe(); window.removeEventListener("pagehide", flush); flush() }
  }, [owner, scope, persist])
  const update = useCallback((change: (value: ChatDraft) => ChatDraft) => {
    const apply = (previous: ChatDraft) => ({ ...change(previous), stamp: Math.max(Date.now(), previous.stamp + 1) })
    if (!initialized.current) pending.current.push(apply)
    const previous = current.current, next = apply(previous)
    current.current = next; setDraft(next)
    if (initialized.current) persist(next, next.files !== previous.files)
  }, [persist])
  const setText = useCallback((value: SetStateAction<string>) => update(previous => ({ ...previous, text: typeof value === "function" ? value(previous.text) : value })), [update])
  const setReply = useCallback((value: SetStateAction<Message | null>) => update(previous => ({ ...previous, reply: typeof value === "function" ? value(previous.reply) : value })), [update])
  const setFiles = useCallback((value: SetStateAction<OutboxFile[]>) => update(previous => ({ ...previous, files: typeof value === "function" ? value(previous.files) : value })), [update])
  return { text: draft.text, reply: draft.reply, files: draft.files, setText, setReply, setFiles, ready }
}

function subscribe(listener: () => void) { window.addEventListener(CHAT_DRAFT_CHANGED, listener); window.addEventListener("storage", listener); return () => { window.removeEventListener(CHAT_DRAFT_CHANGED, listener); window.removeEventListener("storage", listener) } }
export function useChatDraftPreviews(owner: string, conversations: Conversation[]) {
  return JSON.parse(useSyncExternalStore(subscribe, () => JSON.stringify(Object.fromEntries(conversations.map(c => { const hint = readChatDraftHint(owner, chatDraftScope(c)); return [c.id, hint?.text || (hint?.fileIds.length ? "Вкладення" : "")] }))), () => "{}")) as Record<string, string>
}

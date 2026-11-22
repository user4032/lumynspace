"use client"

import { articlePlainText } from "@/lib/article-markdown"

import Link from "next/link"
import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { Bookmark, Loader2, PenSquare, Search, Users } from "lucide-react"
import { getSavedConversation } from "@/lib/actions/chat-tools"
import { toast } from "sonner"
import { ChatOutboxDialog } from "./chat-outbox-dialog"
import { useChatDraftPreviews } from "./use-chat-draft"
import type { Conversation } from "@/types"
import { Button } from "@/components/ui/button"
import { UserAvatar } from "@/components/user-avatar"
import { timeAgo } from "@/lib/format"
import { useNow } from "@/hooks/useNow"
import { cn } from "@/lib/utils"
import { isMockMode } from "@/lib/env"
import { useRealtime } from "@/hooks/useRealtime"
import { NewMessageDialog } from "./new-message-dialog"
import { useI18n } from "@/lib/i18n/context"

function ConversationAvatar({ c }: { c: Conversation }) {
  if (c.group)
    return (
      <span className="relative inline-flex size-10 shrink-0 items-center justify-center rounded-full border bg-subtle">
        <Users className="size-4.5 text-muted-foreground" />
        <span className="absolute -right-0.5 -bottom-0.5 grid size-4.5 place-items-center rounded-full border-2 border-background bg-muted">
          <UserAvatar user={c.group.members[0] ?? c.user} size="md" className="size-3 rounded-full" />
        </span>
      </span>
    )
  return <UserAvatar user={c.user} size="lg" showOnline />
}

export function ConversationList({ conversations, activeId, meId = "u_me" }: { conversations: Conversation[]; activeId?: string; meId?: string }) {
  const { t, locale } = useI18n()
  const now = useNow()
  const router = useRouter()
  const [newOpen, setNewOpen] = useState(false)
  const [query, setQuery] = useState("")
  const [openingSaved, setOpeningSaved] = useState(false)
  const drafts = useChatDraftPreviews(meId, conversations)
  const [activeUnread, setActiveUnread] = useState<{ id: string; count: number } | null>(null)
  useEffect(() => { const received = (event: Event) => { const detail = (event as CustomEvent<{ owner: string; conversation: string; count: number }>).detail; if (detail?.owner === meId && detail.conversation === activeId) setActiveUnread({ id: detail.conversation, count: detail.count }) }; window.addEventListener("lumyn:chat-unread", received); return () => window.removeEventListener("lumyn:chat-unread", received) }, [meId, activeId])
  const saved = conversations.find(c => c.saved)
  const openSaved = async () => {
    if (openingSaved) return
    if (saved) { router.push(`/messages/${saved.id}`); return }
    setOpeningSaved(true)
    try { const result = await getSavedConversation(); if (result.ok) router.push(`/messages/${result.data}`); else toast.error(result.error) }
    catch { toast.error("Не вдалося відкрити «Збережене»") }
    finally { setOpeningSaved(false) }
  }
  const refreshTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => { if (refreshTimer.current) clearTimeout(refreshTimer.current) }, [])
  useRealtime<{ id: string }>({
    table: "messages",
    enabled: !isMockMode,
    onInsert: () => {
      if (refreshTimer.current) clearTimeout(refreshTimer.current)
      refreshTimer.current = setTimeout(() => { if(navigator.onLine)router.refresh() }, 400)
    },
  })
  const q = query.trim().toLowerCase()
  const shown = q
    ? conversations.filter(
        (c) =>
          (c.group ? c.group.title : c.user.name).toLowerCase().includes(q) ||
          c.user.username.includes(q) ||
          (c.group?.members.some((m) => m.name.toLowerCase().includes(q) || m.username.includes(q)) ?? false)
      )
    : conversations
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-14 shrink-0 items-center justify-between border-b px-4">
        <h1 className="text-[17px] font-semibold tracking-tight">{t("chat.conversations")}</h1>
        <Button variant="ghost" size="icon-sm" aria-label={t("chat.newMessage")} onClick={() => !isMockMode && setNewOpen(true)}>
          <PenSquare />
        </Button>
      </div>
      <div className="p-3">
        <label className="flex h-9 items-center gap-2 rounded-md border bg-subtle px-3 text-sm focus-within:border-ring">
          <Search className="size-4 text-muted-foreground" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("chat.searchConversations")} className="flex-1 bg-transparent outline-none placeholder:text-muted-foreground" />
        </label>
      </div>
      {conversations.length === 0 && (
        <p className="px-4 py-10 text-center text-sm text-muted-foreground">{t("chat.noConversations")}</p>
      )}
      <ChatOutboxDialog/>
      <ul className="flex-1 overflow-y-auto px-2 pb-2 no-scrollbar">
        {(!q || "збережене нотатки saved".includes(q)) && <li className="mb-1"><button type="button" onClick={() => void openSaved()} disabled={openingSaved} aria-current={Boolean(saved && activeId === saved.id) || activeId === "saved" ? "page" : undefined} className={cn("flex w-full items-center gap-3 rounded-md px-2.5 py-2.5 text-left transition-colors", Boolean(saved && activeId === saved.id) || activeId === "saved" ? "bg-muted" : "hover:bg-subtle")}><span className="grid size-10 shrink-0 place-items-center rounded-full border bg-subtle">{openingSaved ? <Loader2 className="size-5 animate-spin"/> : <Bookmark className="size-5"/>}</span><span className="min-w-0"><span className="block text-sm font-medium">Збережене</span><span className="block truncate text-[13px] text-muted-foreground">Ваші нотатки, файли й повідомлення</span></span></button></li>}
        {shown.filter(c => !c.saved).map((c) => {
          const last = c.messages[c.messages.length - 1]
          const active = c.id === activeId
          const unread = active && activeUnread?.id === c.id ? activeUnread.count : c.unread
          return (
            <li key={c.id}>
              <Link
                href={`/messages/${c.id}`}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-3 rounded-md px-2.5 py-2.5 transition-colors",
                  active ? "bg-muted" : "hover:bg-subtle"
                )}
              >
                <ConversationAvatar c={c} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className={cn("truncate text-sm", unread ? "font-semibold" : "font-medium")}>
                      {c.group ? `${c.group.title} · ${c.group.members.length + 1}` : c.user.name}
                    </span>
                    <span className="shrink-0 font-mono text-[11px] text-muted-foreground">{last && now ? timeAgo(last.createdAt, now, locale) : ""}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className={cn("truncate text-[13px]", unread ? "text-foreground" : "text-muted-foreground")}>
                      {drafts[c.id] ? <><span className="font-medium text-foreground">Чернетка: </span>{articlePlainText(drafts[c.id])}</> : <>{last?.senderId === meId && <span className="text-muted-foreground">{t("chat.youPrefix")}</span>}{!last?.content && last?.attachments?.some((a) => a.kind === "audio") ? t("chat.audioLabel") : !last?.content && last?.attachments?.length ? t("chat.attachmentsSummary") : articlePlainText(last?.content ?? "")}</>}
                    </span>
                    {unread > 0 && (
                      <span className="inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-brand px-1 font-mono text-[10px] font-semibold text-brand-foreground">
                        {unread}
                      </span>
                    )}
                  </div>
                </div>
              </Link>
            </li>
          )
        })}
      </ul>
      {!isMockMode && <NewMessageDialog open={newOpen} onOpenChange={setNewOpen} />}
    </div>
  )
}

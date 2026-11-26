"use client"

import { articlePlainText } from "@/lib/article-markdown"

import Link from "next/link"
import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { Archive, ArchiveRestore, Bookmark, Check, Loader2, Mail, MoreHorizontal, PenSquare, Pin, PinOff, Search, Users } from "lucide-react"
import { getSavedConversation } from "@/lib/actions/chat-tools"
import { toast } from "sonner"
import { ChatOutboxDialog } from "./chat-outbox-dialog"
import { useChatDraftPreviews } from "./use-chat-draft"
import { useConversationPreferences } from "./use-conversation-preferences"
import { emptyConversationPreference, type ConversationPreferenceAction } from "@/lib/chat-organization"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import type { Conversation, Message } from "@/types"
import { OUTBOX_SENT, type OutboxSent } from "@/lib/chat-outbox"
import { shouldRefreshForMessageInsert } from "@/lib/chat-realtime"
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
  if (c.group?.avatarUrl) return <UserAvatar user={{ username: c.group.title, name: c.group.title, avatarUrl: c.group.avatarUrl }} size="lg"/>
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
  const preferences = useConversationPreferences(meId,conversations)
  const [archiveView,setArchiveView] = useState(Boolean(conversations.find(c => c.id === activeId)?.preference?.archived))
  const [busy,setBusy] = useState<string | null>(null)
  const changing = useRef(false)
  const preferenceFor = (id: string) => preferences.values[id] ?? conversations.find(c => c.id === id)?.preference ?? emptyConversationPreference()
  const changePreference = async (id: string, action: ConversationPreferenceAction) => {
    if (changing.current) return
    changing.current = true; setBusy(id)
    try { const result = await preferences.change(id,action); if (!result.ok) toast.error(result.error); else if (id === activeId && (action === "archive" || action === "unread")) router.push("/messages") }
    catch { toast.error("Не вдалося зберегти. Повторіть спробу") }
    finally { changing.current = false; setBusy(null) }
  }
  const drafts = useChatDraftPreviews(meId, conversations)
  const [activeUnread, setActiveUnread] = useState<{ id: string; count: number } | null>(null)
  useEffect(() => { const received = (event: Event) => { const detail = (event as CustomEvent<{ owner: string; conversation: string; count: number }>).detail; if (detail?.owner === meId && detail.conversation === activeId) setActiveUnread({ id: detail.conversation, count: detail.count }) }; window.addEventListener("lumyn:chat-unread", received); return () => window.removeEventListener("lumyn:chat-unread", received) }, [meId, activeId])
  const [sentPreviews, setSentPreviews] = useState<Record<string, Pick<Message, "senderId" | "content" | "createdAt" | "attachments">>>({})
  useEffect(() => {
    const sent = (event: Event) => {
      const detail = (event as CustomEvent<OutboxSent>).detail
      if (detail?.ownerId !== meId || !detail.conversationId || !detail.message?.id) return
      const { senderId, content, createdAt, attachments } = detail.message
      setSentPreviews(current => ({ ...current, [detail.conversationId]: { senderId, content, createdAt, attachments } }))
    }
    window.addEventListener(OUTBOX_SENT, sent)
    return () => window.removeEventListener(OUTBOX_SENT, sent)
  }, [meId])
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
  const scheduleRefresh = () => {
    if (refreshTimer.current) clearTimeout(refreshTimer.current)
    refreshTimer.current = setTimeout(() => { if (navigator.onLine) router.refresh() }, 400)
  }
  useRealtime<{ id: string; conversation_id?: string; sender_id?: string }>({
    table: "messages",
    enabled: !isMockMode,
    onInsert: row => { if (shouldRefreshForMessageInsert(row, activeId, meId)) scheduleRefresh() },
    onDelete: () => scheduleRefresh(),
  })
  const q = query.trim().toLowerCase()
  const matching = q
    ? conversations.filter(
        (c) =>
          (c.group ? c.group.title : c.user.name).toLowerCase().includes(q) ||
          c.user.username.includes(q) ||
          (c.group?.members.some((m) => m.name.toLowerCase().includes(q) || m.username.includes(q)) ?? false)
      )
    : conversations
  const archiveCount = conversations.filter(c => !c.saved && preferenceFor(c.id).archived).length
  const shown = matching.filter(c => !c.saved && (q || preferenceFor(c.id).archived === archiveView)).sort((a,b) => {
    const ap=preferenceFor(a.id).pinnedAt,bp=preferenceFor(b.id).pinnedAt
    return Number(Boolean(bp))-Number(Boolean(ap)) || (bp && ap ? bp.localeCompare(ap) : 0)
  })
  return (
    <div className="flex h-full flex-col">
      <div data-chat-list-header className="flex h-14 shrink-0 items-center justify-between border-b px-4">
        <h1 className="text-[17px] font-semibold tracking-tight">{t("chat.conversations")}</h1>
        <Button variant="ghost" size="icon-sm" aria-label={t("chat.newMessage")} onClick={() => !isMockMode && setNewOpen(true)}>
          <PenSquare />
        </Button>
      </div>
      <div className="p-3">
        <label data-chat-list-search className="flex h-9 items-center gap-2 rounded-md border bg-subtle px-3 text-sm focus-within:border-ring">
          <Search className="size-4 text-muted-foreground" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("chat.searchConversations")} className="min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-muted-foreground sm:text-sm" />
        </label>
      </div>
      <div className="flex shrink-0 gap-1 px-3 pb-2" aria-label="Список розмов"><Button variant={archiveView ? "ghost" : "secondary"} size="sm" aria-pressed={!archiveView} onClick={() => setArchiveView(false)}>Чати</Button><Button variant={archiveView ? "secondary" : "ghost"} size="sm" aria-pressed={archiveView} onClick={() => setArchiveView(true)}><Archive className="size-3.5"/>Архів{archiveCount ? ` · ${archiveCount}` : ""}</Button></div>
      {conversations.length === 0 && (
        <p className="px-4 py-10 text-center text-sm text-muted-foreground">{t("chat.noConversations")}</p>
      )}
      <ChatOutboxDialog/>
      <ul className="flex-1 overflow-y-auto px-2 pb-2 no-scrollbar">
        {(!archiveView || q) && (!q || "збережене нотатки saved".includes(q)) && <li className="mb-1"><button type="button" onClick={() => void openSaved()} disabled={openingSaved} aria-current={Boolean(saved && activeId === saved.id) || activeId === "saved" ? "page" : undefined} className={cn("flex w-full items-center gap-3 rounded-md px-2.5 py-2.5 text-left transition-colors", Boolean(saved && activeId === saved.id) || activeId === "saved" ? "bg-muted" : "hover:bg-subtle")}><span className="grid size-10 shrink-0 place-items-center rounded-full border bg-subtle">{openingSaved ? <Loader2 className="size-5 animate-spin"/> : <Bookmark className="size-5"/>}</span><span className="min-w-0"><span className="block text-sm font-medium">Збережене</span><span className="block truncate text-[13px] text-muted-foreground">Ваші нотатки, файли й повідомлення</span></span></button></li>}
        {shown.length === 0 && conversations.length > 0 && <li className="px-3 py-8 text-center text-sm text-muted-foreground">{q ? "Розмов не знайдено" : archiveView ? "В архіві поки немає розмов" : archiveCount ? "Усі розмови в архіві" : t("chat.noConversations")}</li>}
        {shown.map((c) => {
          const serverLast = c.messages[c.messages.length - 1]
          const sentPreview = sentPreviews[c.id]
          const last = sentPreview && (!serverLast || sentPreview.createdAt >= serverLast.createdAt) ? sentPreview : serverLast
          const active = c.id === activeId
          const unread = active && activeUnread?.id === c.id ? activeUnread.count : c.unread
          const preference = preferenceFor(c.id)
          const attention = unread > 0 || Boolean(preference.markedUnreadAt)
          return (
            <li key={c.id} className="relative" data-conversation-id={c.id}>
              <Link
                href={`/messages/${c.id}`}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-3 rounded-md py-2.5 pr-11 pl-2.5 transition-colors",
                  active ? "bg-muted" : "hover:bg-subtle"
                )}
              >
                <ConversationAvatar c={c} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className={cn("truncate text-sm", attention ? "font-semibold" : "font-medium")}>
                      {preference.pinnedAt && <Pin aria-label="Закріплена розмова" className="mr-1 inline size-3 text-muted-foreground"/>}{c.group ? `${c.group.title} · ${c.group.members.length + 1}` : c.user.name}
                    </span>
                    <span className="shrink-0 font-mono text-[11px] text-muted-foreground">{last && now ? timeAgo(last.createdAt, now, locale) : ""}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className={cn("truncate text-[13px]", attention ? "text-foreground" : "text-muted-foreground")}>
                      {drafts[c.id] ? <><span className="font-medium text-foreground">Чернетка: </span>{articlePlainText(drafts[c.id])}</> : <>{last?.senderId === meId && <span className="text-muted-foreground">{t("chat.youPrefix")}</span>}{!last?.content && last?.attachments?.some((a) => a.kind === "audio") ? t("chat.audioLabel") : !last?.content && last?.attachments?.length ? t("chat.attachmentsSummary") : articlePlainText(last?.content ?? "")}</>}
                    </span>
                    {preference.markedUnreadAt && unread === 0 && <span aria-label="Позначено непрочитаним" className="size-2 shrink-0 rounded-full bg-brand"/>}
                    {unread > 0 && (
                      <span className="inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-brand px-1 font-mono text-[10px] font-semibold text-brand-foreground">
                        {unread}
                      </span>
                    )}
                  </div>
                </div>
              </Link>
              <DropdownMenu><DropdownMenuTrigger asChild><Button variant="ghost" size="icon-sm" disabled={Boolean(busy)} aria-label={`Дії з розмовою ${c.group?.title ?? c.user.name}`} className="absolute top-1/2 right-1 -translate-y-1/2 rounded-full">{busy === c.id ? <Loader2 className="animate-spin"/> : <MoreHorizontal/>}</Button></DropdownMenuTrigger><DropdownMenuContent align="end"><DropdownMenuItem onSelect={() => void changePreference(c.id,preference.pinnedAt ? "unpin" : "pin")}>{preference.pinnedAt ? <PinOff/> : <Pin/>}{preference.pinnedAt ? "Відкріпити розмову" : "Закріпити розмову"}</DropdownMenuItem><DropdownMenuItem onSelect={() => void changePreference(c.id,preference.archived ? "unarchive" : "archive")}>{preference.archived ? <ArchiveRestore/> : <Archive/>}{preference.archived ? "Повернути з архіву" : "Архівувати"}</DropdownMenuItem><DropdownMenuItem onSelect={() => void changePreference(c.id,preference.markedUnreadAt ? "clear-unread" : "unread")}>{preference.markedUnreadAt ? <Check/> : <Mail/>}{preference.markedUnreadAt ? "Прибрати нагадування" : "Позначити непрочитаним"}</DropdownMenuItem></DropdownMenuContent></DropdownMenu>
            </li>
          )
        })}
      </ul>
      {!isMockMode && <NewMessageDialog open={newOpen} onOpenChange={setNewOpen} />}
    </div>
  )
}

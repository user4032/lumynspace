"use client";

import { PostTextEditor } from "@/components/post-text-editor"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { useGroupMentions } from "./use-group-mentions"
import { mapChatMessage } from "@/lib/chat-message-tools"
import { ChatPoll, CreateChatPoll, useChatPolls } from "./chat-polls"

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useSignedUrls, formatBytes } from "@/lib/chat-files"
import { chatPreviewKind, collectChatFiles } from "@/lib/chat-attachment-picker"
import { gifMime } from "@/lib/gif-media"
import { useChatOutbox } from "./chat-outbox-provider"
import { emitOutboxSent, OUTBOX_SENT, updateOutbox, type OutboxFile, type OutboxSent } from "@/lib/chat-outbox"
import { useOutboxPreviews } from "./use-outbox-previews"
import { ChatToolsDialog } from "./chat-tools-dialog"
import { ChatWallpaperPicker, useChatWallpaper } from "./chat-wallpaper"
import { MessageDelivery } from "./message-delivery"
import { useChatReceipts } from "./use-chat-receipts"
import { useChatDraft } from "./use-chat-draft"
import { useChatPanel } from "./use-chat-panel"
import { ChatLibrary } from "./chat-library"
import { setConversationPreference } from "@/lib/actions/chat-organization"
import { CHAT_PREFERENCE_CHANGED } from "@/lib/chat-organization"
import { ForwardMessagesDialog } from "./forward-messages-dialog"
import { deleteSelectedMessages, listMessagePins, loadChatHistory, loadMessageContext, saveMessageToSelf, saveSelectedMessages, setMessagePin, type ChatBatchResult } from "@/lib/actions/chat-tools"
import { mergeChatMessages } from "@/lib/chat-history"
import { formatVoice, messageSummary, splitLegacy } from "./message-body"
import { TypingIndicator } from "./typing-indicator"
import { MessageBody } from "./message-body"
import { StorySnapshotViewer } from "./story-reply"
import { StoryViewer } from "@/components/stories/story-viewer"
import { ChatInfoPanel } from "./chat-info-panel"
import { ChatSidePanel, useWideChat } from "./chat-side-panel"
import { clearSubmittedPrefix } from "@/lib/chat-composer"
import { EmojiPicker } from "@/components/ui/emoji-picker"
import { AudioFilePreview } from "@/components/audio-file-card"
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowLeft,
  ArrowDown,
  ArrowUp,
  Bookmark,
  Check,
  Clapperboard,
  CornerUpLeft,
  FileText,
  Forward,
  Info,
  Mic,
  List,
  ListChecks,
  Paperclip,
  MoreHorizontal,
  Pin,
  Pencil,
  SmilePlus,
  Search,
  Trash2,
  Users2,
  X,
} from "lucide-react";
import type { ChatAttachment, ChatStorySnapshot, Conversation, Message, StoryGroup } from "@/types";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/user-avatar";
import { deleteMessage, editMessage, reactMessage } from "@/lib/actions/social";
import { confirm } from "@/components/ui/confirm-dialog"
import { getStoryThread } from "@/lib/actions/stories";
import type { MessageReaction } from "@/types";
import { useRealtime, useTypingChannel } from "@/hooks/useRealtime";
import { useNow } from "@/hooks/useNow";
import { useOnlineStatus } from "@/hooks/useOnlineStatus"
import { buildChatTimeline } from "@/lib/chat-dates";
import { MessageGesture } from "./message-gesture";
import { MessageActions } from "./message-actions";
import { currentUser } from "@/lib/mock-data";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { formatTime, nowISO } from "@/lib/format";
import { isMockMode } from "@/lib/env";
import { useMe, useViewer } from "@/lib/viewer-store";
import { useModeration } from "@/components/moderation/use-moderation";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { isHexColor } from "@/lib/accent";
import { useI18n } from "@/lib/i18n/context";
import { Hint } from "@/components/ui/tooltip"

const MOCK_REPLIES = [
  "Ага, бачу 👀",
  "Класно виходить! Покажеш ще мобільну версію?",
  "Супер, дякую 🙌",
  "Давай завтра созвонимось і все обговоримо",
];

const REACTIONS = ["👍", "❤️", "😂", "🔥", "😢", "🎉"] as const;
const recordingClock = () => performance.now()

export function ChatThread({ conversation, viewerId, conversations = [] }: { conversation: Conversation; viewerId?: string; conversations?: Conversation[] }) {
  const { t, locale } = useI18n();
  const peerOnline = useOnlineStatus(conversation.user.id, conversation.user.online)
  const reducedMotion=useReducedMotion()
  const [initialLatestAt] = useState(() => {
    const latest = conversation.messages.at(-1)
    return latest ? Date.parse(latest.createdAt) : -Infinity
  })
  const [messages, setMessages] = useState<Message[]>(conversation.messages);
  const now = useNow();
  const [sending, setSending] = useState(false)
  const sendingRef = useRef(false)
  const [reactions, setReactions] = useState<Record<string, MessageReaction[]>>({})
  const [reactionPulses, setReactionPulses] = useState<Record<string, number>>({})
  const reactionReady = useRef(false)
  const pulseSequence = useRef(0)
  const pulseTimers = useRef<Set<ReturnType<typeof setTimeout>>>(new Set())
  useEffect(() => { const timers = pulseTimers.current; return () => timers.forEach(clearTimeout) }, [])
  const refreshReactions = useRef<(() => void) | null>(null)
  const pulseReaction = (id: string, emoji: string) => {
    const root = scrollerRef.current, node = root?.querySelector(`[data-message-id="${id}"]`)
    if (!root || !node || document.visibilityState !== "visible") return
    const bounds = node.getBoundingClientRect(), viewport = root.getBoundingClientRect()
    if (bounds.bottom < viewport.top || bounds.top > viewport.bottom) return
    const key = `${id}:${emoji}`
    const stamp = ++pulseSequence.current
    setReactionPulses(values => ({ ...values, [key]: stamp }))
    const timer = setTimeout(() => { pulseTimers.current.delete(timer); setReactionPulses(values => { if (values[key] !== stamp) return values; const next = { ...values }; delete next[key]; return next }) }, 350)
    pulseTimers.current.add(timer)
  }
  const [pickerFor, setPickerFor] = useState<string | null>(null)
  const [actionMessage,setActionMessage] = useState<Message|null>(null)
  const [selectionMode, setSelectionMode] = useState(false)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [batchBusy, setBatchBusy] = useState(false)
  const [forwardIds, setForwardIds] = useState<string[]>([])
  const [pollOpen, setPollOpen] = useState(false)
  const composerRef = useRef<HTMLDivElement>(null)
  const replyToMessage = (message:Message) => {if(message.delivery)return;setReplyTo(message);composerRef.current?.querySelector("textarea")?.focus()}
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editText, setEditText] = useState("")
  const [savingEdit, setSavingEdit] = useState(false)
  const [infoOpen, setInfoOpen] = useState(false)
  const wideChat = useWideChat()
  const [toolMode, setToolMode] = useState<"search" | "pins" | null>(null)
  const [pins, setPins] = useState<Message[]>([])
  const [pinCursor, setPinCursor] = useState(0)
  const [pinsError, setPinsError] = useState(false)
  const [historyContext, setHistoryContext] = useState(false)
  const [hasMoreBefore, setHasMoreBefore] = useState(Boolean(conversation.hasMoreBefore))
  const [hasMoreAfter, setHasMoreAfter] = useState(Boolean(conversation.hasMoreAfter))
  const [loadingPage, setLoadingPage] = useState(false)
  const [nearLatest, setNearLatest] = useState(!conversation.firstUnread && !conversation.hasMoreAfter)
  const [unreadArrival, setUnreadArrival] = useState(0)
  const [unreadMarker, setUnreadMarker] = useState(conversation.firstUnread?.id ?? null)
  const historyGeneration = useRef(0), historyBusy = useRef(false), historyRetryAt = useRef(0)
  const catchUpRef = useRef<() => void>(() => {})
  const prependAnchor = useRef<{ id: string; top: number } | null>(null)
  const initialPositioned = useRef(false)
  const [highlight, setHighlight] = useState<string | null>(null)
  const [loadingContext, setLoadingContext] = useState(false)
  const infoButtonRef = useRef<HTMLButtonElement>(null)
  const [storyPeek, setStoryPeek] = useState<{
    story: ChatStorySnapshot
    group: StoryGroup | null
    loading: boolean
    unavailable: boolean
  } | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const gifRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [typing, setTyping] = useState(false);
  const [typingUserId, setTypingUserId] = useState<string | null>(null);
  const historyRef = useRef<HTMLDivElement>(null)
  const scrollerRef = useRef<HTMLDivElement>(null)
  const followLatest = useRef(true)
  const scrollLatestAfterLoad = useRef(false)
  const userScrollUntil = useRef(0)
  const scrollToLatest = useCallback(() => {
    const scroller = scrollerRef.current
    if (scroller && followLatest.current) scroller.scrollTop = scroller.scrollHeight
  }, [])
  const replyIdx = useRef(0);
  const blocked = useViewer((s) => s.blocked.includes(conversation.user.id));
  const { block } = useModeration();
  const router = useRouter();
  const me = useMe();
  const meId = viewerId || (isMockMode ? currentUser.id : me.id)
  const { mode: sideMode, setMode: setSideMode } = useChatPanel(meId, Boolean(conversation.saved))
  const reminder = conversation.preference?.markedUnreadAt
  useEffect(() => {
    if (!reminder || conversation.saved || isMockMode) return
    let active = true, running = false, done = false
    const clear = async () => {
      if (!active || running || done || !navigator.onLine || document.visibilityState !== "visible" || !document.hasFocus()) return
      running = true
      try { const result = await setConversationPreference(conversation.id,"clear-unread",meId,reminder); if (active && result.ok) { done = true; window.dispatchEvent(new CustomEvent(CHAT_PREFERENCE_CHANGED,{detail:{owner:meId,id:conversation.id,value:result.data}})) } } catch {} finally { running = false }
    }
    const timer = setTimeout(() => void clear(),150)
    window.addEventListener("focus",clear); window.addEventListener("online",clear); document.addEventListener("visibilitychange",clear)
    return () => { active=false; clearTimeout(timer); window.removeEventListener("focus",clear); window.removeEventListener("online",clear); document.removeEventListener("visibilitychange",clear) }
  },[conversation.id,conversation.saved,meId,reminder])
  const { text, setText, files: localFiles, setFiles: setLocalFiles, reply: replyTo, setReply: setReplyTo, ready: draftReady } = useChatDraft(meId, conversation)
  const localFilesRef = useRef(localFiles)
  useEffect(() => { localFilesRef.current = localFiles }, [localFiles])
  const mentions = useGroupMentions(text, setText, conversation.group?.members, composerRef)
  const convId = conversation.id
  const audioRoutes = [`/messages/${convId}`, ...(!conversation.group && !conversation.saved ? [`/messages/${conversation.user.username}`] : [])]
  const wallpaper = useChatWallpaper(meId, convId)
  const isSaved = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(convId);
  // Keep a separate cursor so a live insert cannot skip rows missed while offline.
  const historyTail = conversation.messages.at(-1)
  const syncCursor = useRef({ id: historyTail?.id ?? "00000000-0000-0000-0000-000000000000", at: historyTail?.createdAt ?? "1970-01-01T00:00:00Z" })
  useEffect(() => {
    if (!isSaved || isMockMode || historyContext || hasMoreAfter) return
    let active = true, running = false
    const catchUp = async () => {
      if (!active || running || !navigator.onLine || document.visibilityState !== "visible") return
      running = true
      try {
        while (active) {
          const result = await loadChatHistory(convId, syncCursor.current, "after")
          if (!active || !result.ok) break
          const rows = result.data.messages, last = rows.at(-1)
          if (!last) break
          syncCursor.current = { id: last.id, at: last.createdAt }
          setMessages(current => mergeChatMessages(current, rows))
          if (!result.data.more) break
        }
      } catch { /* Retry on reconnect or the next visible interval. */ }
      finally { running = false }
    }
    catchUpRef.current = () => { void catchUp() }
    void catchUp()
    const timer = setInterval(catchUp, 30000)
    window.addEventListener("online", catchUp)
    document.addEventListener("visibilitychange", catchUp)
    return () => { active = false; catchUpRef.current = () => {}; clearInterval(timer); window.removeEventListener("online", catchUp); document.removeEventListener("visibilitychange", catchUp) }
  }, [convId, isSaved, historyContext, hasMoreAfter])
  const outbox = useChatOutbox()
  const queued = useMemo(() => (outbox?.items ?? []).filter(item => item.ownerId === meId && (item.conversationId === convId || !isSaved && item.recipientId === conversation.user.id)), [outbox?.items, meId, convId, isSaved, conversation.user.id])
  const previewFiles = useMemo(() => [...localFiles, ...queued.flatMap(item => item.files)], [localFiles, queued])
  const localUrls = useOutboxPreviews(previewFiles)
  const timelineMessages = useMemo<Message[]>(() => [...messages, ...(!historyContext && !hasMoreAfter ? queued.filter(item => !messages.some(m => m.id === item.id)).map(item => ({ id: `local-${item.id}`, senderId: meId, content: item.content, createdAt: item.createdAt, replyTo: item.replyTo, delivery: item.status, deliveryError: item.error, attachments: [...item.attachments, ...item.files.map(file => ({ kind: file.type.startsWith("image/") ? "image" as const : file.type.startsWith("audio/") ? "audio" as const : "file" as const, path: file.id, name: file.name, mime: file.type, size: file.blob.size, duration: file.duration }))] })) : [])].sort((a,b) => a.createdAt.localeCompare(b.createdAt)), [messages, queued, meId, historyContext, hasMoreAfter])
  const timeline = useMemo(() => buildChatTimeline(timelineMessages, now, locale), [timelineMessages, now, locale])
  const canPin = !conversation.group || conversation.createdBy === meId
  const chatPolls = useChatPolls(convId, messages.map(message => message.id), !isMockMode && isSaved)
  const selectedMessages = useMemo(() => messages.filter(message => selectedIds.has(message.id) && !message.delivery), [messages, selectedIds])
  const { peerReadAt, unreadCount, firstUnread } = useChatReceipts(conversation, meId, messages, scrollerRef, isSaved, unreadArrival)

  useLayoutEffect(() => {
    const scroller = scrollerRef.current
    if (!scroller) return
    if (scrollLatestAfterLoad.current) {
      scrollLatestAfterLoad.current = false
      prependAnchor.current = null
      scrollToLatest()
      return
    }
    if (prependAnchor.current) {
      const anchor = prependAnchor.current
      const element = [...scroller.querySelectorAll<HTMLElement>("[data-message-id]")].find(node => node.dataset.messageId === anchor.id)
      if (element) scroller.scrollTo({ top: scroller.scrollTop + element.getBoundingClientRect().top - anchor.top, behavior: "instant" })
      prependAnchor.current = null
    }
    if (!initialPositioned.current) {
      initialPositioned.current = true
      const first = [...scroller.querySelectorAll<HTMLElement>("[data-message-id]")].find(node => node.dataset.messageId === conversation.firstUnread?.id)
      if (first) { followLatest.current = false; scroller.scrollTo({ top: scroller.scrollTop + first.getBoundingClientRect().top - scroller.getBoundingClientRect().top - 40, behavior: "instant" }) }
    }
  }, [messages, conversation.firstUnread?.id, scrollToLatest])

  useEffect(() => {
    if (isMockMode) return
    for (const item of queued) {
      const confirmed = messages.find(message => message.id === item.id && message.senderId === meId)
      if (!confirmed) continue
      void updateOutbox(meId, item.id, () => null).then(changed => { if (changed) emitOutboxSent({ ownerId: meId, conversationId: convId, recipientId: conversation.user.id, message: confirmed }) }).catch(() => {})
    }
  }, [queued, messages, meId, convId, conversation.user.id])

  const refreshPins = useCallback(async () => {
    if (isMockMode || !navigator.onLine) return
    try { const result = await listMessagePins(convId); if (result.ok) { setPins(result.data); setPinsError(false) } else setPinsError(true) }
    catch { setPinsError(true) }
  }, [convId, setPins, setPinsError])
  useEffect(() => {
    let active = true
    if (!isMockMode && navigator.onLine) void listMessagePins(convId).then(result => { if (active) { if (result.ok) { setPins(result.data); setPinsError(false) } else setPinsError(true) } }).catch(() => { if (active) setPinsError(true) })
    const timer = setInterval(() => { if (document.visibilityState === "visible") void refreshPins() }, 20000)
    return () => { active = false; clearInterval(timer) }
  }, [refreshPins, convId])

  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = []
    const sent = (event: Event) => {
      const detail = (event as CustomEvent<OutboxSent>).detail
      if (detail.ownerId !== meId || !(detail.conversationId === convId || !isSaved && detail.recipientId === conversation.user.id)) return
      if (!historyContext && !hasMoreAfter) setMessages(rows => rows.some(row => row.id === detail.message.id) ? rows : [...rows, detail.message])
      if (detail.mock && !conversation.saved) {
        timers.push(setTimeout(() => setTyping(true), 700))
        timers.push(setTimeout(() => { setTyping(false); setMessages(rows => [...rows, { id: `mock-${crypto.randomUUID()}`, senderId: conversation.user.id, content: MOCK_REPLIES[replyIdx.current++ % MOCK_REPLIES.length], createdAt: new Date(Math.max(Date.parse(nowISO()), ...rows.map(row => Date.parse(row.createdAt))) + 1).toISOString() }]) }, 2400))
      }
    }
    window.addEventListener(OUTBOX_SENT, sent)
    return () => { window.removeEventListener(OUTBOX_SENT, sent); timers.forEach(clearTimeout) }
  }, [meId, convId, isSaved, conversation.user.id, conversation.saved, historyContext, hasMoreAfter])

  useEffect(() => {
    scrollToLatest()
  }, [timelineMessages.length, typing, scrollToLatest]);

  useEffect(() => {
    if (typeof ResizeObserver === "undefined" || !historyRef.current) return
    const observer = new ResizeObserver(scrollToLatest)
    observer.observe(historyRef.current)
    return () => observer.disconnect()
  }, [scrollToLatest])

  useRealtime<{
    id: string;
    sender_id: string;
    content: string;
    created_at: string;
    edited_at?: string | null;
    attachments?: ChatAttachment[];
    system_event?: Message["systemEvent"];
    forwarded_from?: Message["forwardedFrom"];
  }>({
    table: "messages",
    filter: `conversation_id=eq.${convId}`,
    // UUID conversation ids cover every persisted chat (direct, group and saved).
    enabled: !isMockMode,
    onReconnected: () => catchUpRef.current(),
    onInsert: (row) => {
      setUnreadArrival(value => value + 1)
      if (historyContext || hasMoreAfter) return
      const incoming: Message = mapChatMessage(row);
      setMessages((m) => {
        if (m.some((x) => x.id === row.id)) return m.map(message => message.id === row.id ? { ...message, createdAt: row.created_at } : message);
        const localIdx = m.findIndex((x) => x.id.startsWith("local-") && x.senderId === row.sender_id && x.content === row.content && (x.attachments?.length ?? 0) === (row.attachments?.length ?? 0));
        if (localIdx >= 0) return m.map((x, i) => (i === localIdx ? incoming : x));
        return [...m, incoming];
      });
      if (row.sender_id !== meId) {
        setTyping(false);
      }
    },
    onUpdate: (row) => {
      setMessages((list) =>
        list.map((m) =>
          m.id === row.id
            ? { ...m, ...mapChatMessage(row) }
            : m,
        ),
      );
    },
    onDelete: (old) => {
      if (!old.id) return;
      setMessages((list) => list.filter((m) => m.id !== old.id));
      setSelectedIds(ids => new Set([...ids].filter(id => id !== old.id)))
      setReplyTo(current => current?.id === old.id ? null : current)
      setReactions((map) => {
        if (!(old.id! in map)) return map;
        const next = { ...map };
        delete next[old.id!];
        return next;
      });
    },
  });

  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTypingSent = useRef(0);
  const typingUser = conversation.group ? conversation.group.members.find(user => user.id === typingUserId) ?? (isMockMode ? conversation.group.members[0] : undefined) : conversation.user;
  const notifyTyping = useTypingChannel(isSaved && !isMockMode ? convId : "", meId, (userId) => {
    if (conversation.group ? !conversation.group.members.some(user => user.id === userId) : conversation.user.id !== userId) return;
    setTypingUserId(userId);
    setTyping(true);
    if (typingTimer.current) clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => setTyping(false), 3000);
  });
  const onType = (value: string) => {
    setText(value);
    mentions.update(value)
    if (isMockMode || !isSaved || !value) return;
    const t = performance.now();
    if (t - lastTypingSent.current > 2000) {
      lastTypingSent.current = t;
      notifyTyping();
    }
  };
  const addFiles = useCallback((incoming: File[]) => {
    if (!incoming.length) return
    if (isMockMode) {
      const gifs = incoming.filter(file => gifMime(file.type, file.name))
      if (gifs.length !== incoming.length) toast(t("chat.filesSupabaseOnly"))
      incoming = gifs
    }
    const allowed = collectChatFiles(incoming, localFilesRef.current.length, name => toast.error(`${name}: максимум 25 МБ`))
    if (!allowed.length) return
    setLocalFiles(current => [...current, ...allowed])
  }, [setLocalFiles, t])

  const onPickFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? [])
    e.target.value = ""
    addFiles(files)
  }

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if (!composerRef.current?.contains(document.activeElement)) return
      const items = e.clipboardData?.items
      if (!items?.length) return
      const files: File[] = []
      for (let index = 0; index < items.length; index++) {
        if (items[index].kind !== "file") continue
        const file = items[index].getAsFile()
        if (file) files.push(file)
      }
      if (!files.length) return
      e.preventDefault()
      addFiles(files)
    }
    window.addEventListener("paste", onPaste)
    return () => window.removeEventListener("paste", onPaste)
  }, [addFiles])
  const msgUrls = useSignedUrls(messages.flatMap((m) => m.attachments ?? []));
  const urls = { ...msgUrls, ...localUrls };

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase || isMockMode) return;
    const ids = messages.slice(-100).map((m) => m.id).filter((id) => !id.startsWith("local-"));
    if (!ids.length) return;
    let cancelled = false;
    let request = 0
    const refresh = () => { const current = ++request; void supabase
      .from("message_reactions")
      .select("message_id, user_id, emoji")
      .in("message_id", ids)
      .limit(1000)
      .then((res: { data: unknown }) => {
        const rows = (res.data as { message_id: string; user_id: string; emoji: string }[] | null) ?? [];
        if (cancelled || current !== request) return;
        const grouped = new Map<string, Map<string, { count: number; mine: boolean }>>();
        for (const r of rows) {
          const byEmoji = grouped.get(r.message_id) ?? new Map();
          const cur = byEmoji.get(r.emoji) ?? { count: 0, mine: false };
          byEmoji.set(r.emoji, { count: cur.count + 1, mine: cur.mine || r.user_id === meId });
          grouped.set(r.message_id, byEmoji);
        }
        const map: Record<string, MessageReaction[]> = {};
        for (const [mid, byEmoji] of grouped)
          map[mid] = [...byEmoji.entries()].map(([emoji, v]) => ({ emoji, count: v.count, mine: v.mine }));
        setReactions(map);
        reactionReady.current = true
      }); }
    refreshReactions.current = refresh
    refresh()
    return () => {
      cancelled = true;
      refreshReactions.current = null
      reactionReady.current = false
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- вантажимо при зміні кількості повідомлень
  }, [messages.length, convId, meId]);

  useRealtime<{ message_id: string; user_id: string; emoji: string }>({
    table: "message_reactions", enabled: !isMockMode && isSaved,
    onInsert: row => { if (!messages.some(message => message.id === row.message_id)) return; if (reactionReady.current && row.user_id !== meId) pulseReaction(row.message_id, row.emoji); refreshReactions.current?.() },
    onUpdate: () => refreshReactions.current?.(), onDelete: () => refreshReactions.current?.(),
  })

  const toggleReaction = (m: Message, emoji: string) => {
    if (m.delivery) return
    const list = reactions[m.id] ?? [];
    const existing = list.find((r) => r.emoji === emoji);
    const on = !existing?.mine;
    if (on) pulseReaction(m.id, emoji)
    setPickerFor(null);
    setReactions((map) => {
      const next = [...(map[m.id] ?? [])];
      const i = next.findIndex((r) => r.emoji === emoji);
      if (on) {
        if (i >= 0) next[i] = { ...next[i], count: next[i].count + 1, mine: true };
        else next.push({ emoji, count: 1, mine: true });
      } else if (i >= 0) {
        const c = next[i].count - 1;
        if (c <= 0) next.splice(i, 1);
        else next[i] = { ...next[i], count: c, mine: false };
      }
      return { ...map, [m.id]: next };
    });
    void reactMessage(m.id, emoji, on).then((res) => {
      if (!res.ok) {
        toast.error(res.error);
        setReactions((map) => ({ ...map, [m.id]: list }));
      }
    });
  };
  const isGroupAdmin = Boolean(conversation.group && conversation.createdBy && conversation.createdBy === meId);
  const canDelete = (m: Message) => !m.id.startsWith("local-") && (m.senderId === meId || isGroupAdmin);
  const toggleSelected = (message: Message) => {
    if (batchBusy || message.delivery) return
    const next = new Set([...selectedIds].filter(id => messages.some(row => row.id === id)))
    if (next.has(message.id)) next.delete(message.id)
    else { if (next.size >= 20) { toast.error("Можна вибрати до 20 повідомлень"); return } next.add(message.id) }
    setSelectedIds(next)
  }
  const finishBatch = (result: ChatBatchResult, verb: string) => {
    setSelectedIds(ids => new Set([...ids].filter(id => !result.completed.includes(id))))
    if (result.completed.length) toast.success(`${verb}: ${result.completed.length}`)
    if (result.failed.length) toast.error(`${result.failed.length} не вдалося: ${result.failed[0].error}`)
    else setSelectionMode(false)
  }
  const saveSelection = async () => {
    if (batchBusy || !selectedMessages.length) return
    setBatchBusy(true)
    try { const result = await saveSelectedMessages(convId, selectedMessages.map(m => m.id), meId); if (!result.ok) toast.error(result.error); else finishBatch(result.data, "Збережено") }
    catch { toast.error("Не вдалося зберегти вибране. Спробуйте ще раз") }
    finally { setBatchBusy(false) }
  }
  const deleteSelection = async () => {
    if (batchBusy || !selectedMessages.length || !selectedMessages.every(canDelete)) return
    const ids = selectedMessages.map(message => message.id)
    if (!await confirm({ title: `Видалити повідомлення: ${ids.length}?`, description: "Вони зникнуть для учасників розмови. Скасувати видалення буде неможливо.", confirmText: "Видалити", cancelText: "Скасувати", destructive: true })) return
    setBatchBusy(true)
    try {
      const result = await deleteSelectedMessages(convId, ids, meId)
      if (!result.ok) toast.error(result.error)
      else { setMessages(rows => rows.filter(row => !result.data.completed.includes(row.id))); setReplyTo(current => current && result.data.completed.includes(current.id) ? null : current); finishBatch(result.data, "Видалено") }
    } catch { toast.error("Не вдалося видалити вибране. Спробуйте ще раз") }
    finally { setBatchBusy(false) }
  }
  const beginEdit = (m: Message) => {
    if (chatPolls.polls.has(m.id)) return
    setEditingId(m.id);
    setEditText(m.content);
    setPickerFor(null);
  };
  const cancelEdit = () => {
    setEditingId(null);
    setEditText("");
  };
  const submitEdit = async (m: Message) => {
    const next = editText.trim();
    if (!next) return toast.error(t("chat.emptyMessage"));
    if (next === m.content.trim()) return cancelEdit();
    setSavingEdit(true);
    const res = await editMessage(m.id, next);
    setSavingEdit(false);
    if (!res.ok) return toast.error(res.error);
    setMessages((list) =>
      list.map((x) =>
        x.id === m.id ? { ...x, content: next, editedAt: new Date().toISOString() } : x,
      ),
    );
    cancelEdit();
  };
  const removeMessage = async (m: Message) => {
    if (!(await confirm({ title: t("chat.deleteTitle"), description: t("chat.deleteDesc"), confirmText: t("chat.delete"), cancelText: t("chat.cancel"), destructive: true }))) return;
    const res = await deleteMessage(m.id);
    if (!res.ok) return toast.error(res.error);
    setMessages((list) => list.filter((x) => x.id !== m.id));
    setReactions((map) => {
      const next = { ...map };
      delete next[m.id];
      return next;
    });
    if (editingId === m.id) cancelEdit();
  };
  const openStory = async (story: ChatStorySnapshot) => {
    setStoryPeek({ story, group: null, loading: true, unavailable: false })
    const res = await getStoryThread(story.id)
    if (!res.ok) {
      toast.error(res.error)
      setStoryPeek((cur) => (cur && cur.story.id === story.id ? { ...cur, loading: false, unavailable: true } : cur))
      return
    }
    setStoryPeek((cur) =>
      cur && cur.story.id === story.id ? { ...cur, loading: false, group: res.data ?? null, unavailable: !res.data } : cur,
    )
  }
  const [recording, setRecording] = useState(false)
  const [recSeconds, setRecSeconds] = useState(0)
  const recordingStarted = useRef(0)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const recTimer = useRef<ReturnType<typeof setInterval> | null>(null)
  const stopLock = useRef(false)

  const teardownRecording = () => {
    if (recTimer.current) clearInterval(recTimer.current)
    recTimer.current = null
    recorderRef.current?.stream.getTracks().forEach((t) => t.stop())
    recorderRef.current = null
    chunksRef.current = []
    stopLock.current = false
    setRecording(false)
    setRecSeconds(0)
  }

  const startRecording = async () => {
    if (isMockMode) return toast(t("chat.voiceSupabaseOnly"))
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined")
      return toast(t("chat.voiceUnsupported"))
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const mime = ["audio/mp4;codecs=mp4a.40.2", "audio/mp4", "audio/webm;codecs=opus", "audio/webm"].find(m => MediaRecorder.isTypeSupported(m))
      const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined)
      chunksRef.current = []
      rec.ondataavailable = (e) => e.data.size && chunksRef.current.push(e.data)
      rec.onstop = () => stream.getTracks().forEach((t) => t.stop())
      recorderRef.current = rec
      rec.start(250)
      recordingStarted.current = recordingClock()
      setRecording(true)
      setRecSeconds(0)
      recTimer.current = setInterval(() => {
        const seconds = Math.min(120, Math.floor((recordingClock() - recordingStarted.current) / 1000))
        setRecSeconds(seconds)
        if (seconds >= 120) void finalizeRecording(true)
      }, 1000)
    } catch {
      toast.error(t("chat.microphoneDenied"))
    }
  }

  const finalizeRecording = async (shouldSend: boolean) => {
    const rec = recorderRef.current
    if (!rec || stopLock.current) return
    stopLock.current = true
    const seconds = Math.min(120, (recordingClock() - recordingStarted.current) / 1000)
    const chunks = chunksRef.current
    if (rec.state !== "inactive") {
      await new Promise<void>(resolve => {
        rec.addEventListener("stop", () => resolve(), { once: true })
        rec.stop()
      })
    }
    teardownRecording()
    if (!shouldSend || seconds < 1 || !chunks.length) return
    const recordedMime = (chunks[0].type || rec.mimeType || "audio/webm").split(";")[0]
    const type = recordedMime.replace(/^video\//, "audio/")
    const ext = type === "audio/mp4" ? "m4a" : "webm"
    const file = new File(chunks, `voice.${ext}`, { type })
    await send([{ id: crypto.randomUUID(), blob: file, name: file.name, type, duration: seconds }])
  }
  const sendRecording = () => void finalizeRecording(true)
  const cancelRecording = () => void finalizeRecording(false)

  const pinMessage = async (message: Message, on: boolean) => {
    if (!canPin || message.delivery) return
    if (isMockMode) { setPins(rows => on ? [message, ...rows.filter(row => row.id !== message.id)].slice(0,10) : rows.filter(row => row.id !== message.id)); return }
    try { const result = await setMessagePin(message.id, on); if (!result.ok) toast.error(result.error); else await refreshPins() }
    catch { toast.error("Не вдалося змінити закріплення") }
  }
  const saveMessage = async (message: Message) => {
    try {
      const result = await saveMessageToSelf(message.id)
      if (!result.ok) { toast.error(result.error); return }
      toast.success("Копію збережено у «Збережене»", { action: { label: "Відкрити", onClick: () => router.push(`/messages/${result.data}`) } })
    } catch { toast.error("Не вдалося зберегти повідомлення") }
  }
  const jumpToMessage = async (message: Pick<Message, "id">) => {
    if (loadingContext) return
    followLatest.current = false
    setSelectionMode(false); setSelectedIds(new Set())
    setLoadingContext(true)
    historyGeneration.current++
    try {
      if (!messages.some(row => row.id === message.id)) {
        const result = await loadMessageContext(convId, message.id)
        if (!result.ok) { toast.error(result.error); return }
        setMessages(result.data)
        setHistoryContext(true)
        setHasMoreBefore(true); setHasMoreAfter(true)
      }
      setHighlight(message.id)
      requestAnimationFrame(() => requestAnimationFrame(() => {
        const scroller = scrollerRef.current
        const target = scroller?.querySelector<HTMLElement>(`[data-message-id="${message.id}"]`)
        if (scroller && target) scroller.scrollTo({ top: scroller.scrollTop + target.getBoundingClientRect().top - scroller.getBoundingClientRect().top - scroller.clientHeight / 2 + target.clientHeight / 2, behavior: reducedMotion ? "instant" : "smooth" })
      }))
    } catch { toast.error("Не вдалося відкрити повідомлення") }
    finally { setLoadingContext(false) }
  }
  const returnToLatest = async () => {
    historyGeneration.current++
    setLoadingContext(true)
    try {
      const result = await loadMessageContext(convId)
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      setHistoryContext(false)
      setHighlight(null)
      setHasMoreBefore(result.data.length >= 200)
      setHasMoreAfter(false)
      setNearLatest(true)
      userScrollUntil.current = 0
      followLatest.current = true
      scrollLatestAfterLoad.current = true
      setMessages(result.data)
    }
    catch { toast.error("Не вдалося завантажити останні повідомлення") }
    finally { setLoadingContext(false) }
  }

  const jumpToLatest = () => {
    if (historyContext || hasMoreAfter) {
      void returnToLatest()
      return
    }
    historyGeneration.current++
    prependAnchor.current = null
    userScrollUntil.current = 0
    followLatest.current = true
    const scroller = scrollerRef.current
    scroller?.scrollTo({ top: scroller.scrollHeight, behavior: reducedMotion ? "instant" : "smooth" })
  }

  const loadHistoryPage = async (direction: "before" | "after", manual = false) => {
    if (historyBusy.current || loadingContext || !navigator.onLine || !manual && Date.now() < historyRetryAt.current || direction === "before" && !hasMoreBefore || direction === "after" && !hasMoreAfter) return
    const cursor = direction === "before" ? messages[0] : messages.at(-1)
    if (!cursor) return
    const generation = historyGeneration.current
    historyBusy.current = true; setLoadingPage(true); followLatest.current = false
    try {
      const result = await loadChatHistory(convId, { id: cursor.id, at: cursor.createdAt }, direction)
      if (generation !== historyGeneration.current) return
      if (!result.ok) { historyRetryAt.current = Date.now() + 3000; toast.error(result.error); return }
      const scroller = scrollerRef.current
      if (scroller) { const top = scroller.getBoundingClientRect().top; const anchor = [...scroller.querySelectorAll<HTMLElement>("[data-message-id]")].find(element => element.getBoundingClientRect().bottom > top); if (anchor) prependAnchor.current = { id: anchor.dataset.messageId!, top: anchor.getBoundingClientRect().top } }
      setMessages(current => mergeChatMessages(current, result.data.messages))
      if (direction === "before") setHasMoreBefore(result.data.more); else setHasMoreAfter(result.data.more)
    } catch { historyRetryAt.current = Date.now() + 3000; toast.error("Не вдалося завантажити історію. Спробуйте ще раз") }
    finally { historyBusy.current = false; setLoadingPage(false) }
  }

  const send = async (voiceFiles?: OutboxFile[]) => {
    if (sendingRef.current) return
    const submittedText = text
    const content = voiceFiles ? "" : text.trim()
    const attachments: ChatAttachment[] = []
    const files = voiceFiles ?? localFiles
    if (!content && !attachments.length && !files.length) return
    if (!outbox) { toast.error("Черга повідомлень ще не готова"); return }
    sendingRef.current = true
    setSending(true)
    followLatest.current = true
    userScrollUntil.current = 0
    if (!voiceFiles) composerRef.current?.querySelector("textarea")?.focus({ preventScroll: true })
    const reply = replyTo?.id ?? null
    try {
      await outbox.enqueue({ id: crypto.randomUUID(), ownerId: meId, conversationId: isSaved || isMockMode ? convId : null, recipientId: conversation.user.id, content, attachments, files, replyTo: reply, createdAt: isMockMode ? new Date(Math.max(Date.parse(nowISO()), ...timelineMessages.map(row => Date.parse(row.createdAt))) + 1).toISOString() : nowISO(), status: "queued", attempts: 0, nextAttempt: 0 })
      if (!voiceFiles) {
        setText(current => clearSubmittedPrefix(current, submittedText))
        setLocalFiles(current => current.filter(item => !files.some(sent => sent.id === item.id)))
      }
      setReplyTo(current => current?.id === reply ? null : current)
      if (historyContext || hasMoreAfter) void returnToLatest()
    } catch (error) {
      if (voiceFiles) setLocalFiles(current => [...current, ...voiceFiles])
      toast.error(error instanceof Error ? error.message : "Не вдалося зберегти повідомлення. Текст залишився в редакторі")
    } finally { sendingRef.current = false; setSending(false) }
  }

  const pinIndex = pins.length ? pinCursor % pins.length : 0
  const visiblePin = pins[pinIndex]
  const showSend = Boolean(text.trim() || localFiles.length || sending)
  const openPins = () => {
    void refreshPins()
    setToolMode("pins")
  }
  const toggleChatInfo = () => {
    if (wideChat) setSideMode(mode => mode === "profile" ? "hidden" : "profile")
    else setInfoOpen(open => !open)
  }

  return (
    <div data-chat-thread className="relative flex h-full min-h-0 min-w-0">
    <div data-chat-column data-chat-wallpaper={wallpaper.style ? "" : undefined} style={wallpaper.style} className="flex h-full min-w-0 flex-1 flex-col">
      <div data-chat-topbar className="flex h-14 shrink-0 items-center gap-2 border-b px-3 sm:gap-3 sm:px-4">
        <Button
          variant="ghost"
          size="icon-sm"
          asChild
          className="rounded-full lg:hidden"
        >
          <Link href="/messages" aria-label={t("chat.back")}>
            <ArrowLeft />
          </Link>
        </Button>
        {conversation.saved ? <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3"><span className="grid size-8 shrink-0 place-items-center rounded-full border bg-subtle"><Bookmark className="size-4"/></span><div className="min-w-0"><p className="truncate text-sm font-semibold">Збережене</p><p className="truncate text-xs text-muted-foreground">Доступно лише вам</p></div></div> : conversation.group ? (
          <button
            type="button"
            onClick={toggleChatInfo}
            className="flex min-w-0 flex-1 items-center gap-3 rounded-md px-1 py-0.5 text-left transition-colors hover:bg-subtle/60"
          >
            {conversation.group.avatarUrl ? <UserAvatar user={{ username: conversation.group.title, name: conversation.group.title, avatarUrl: conversation.group.avatarUrl }} size="md"/> : <span className="grid size-8 shrink-0 place-items-center rounded-full bg-subtle"><Users2 className="size-4 text-muted-foreground"/></span>}
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold">{conversation.group.title}</span>
              <span className="block text-xs text-muted-foreground">
                {typing ? <span className="text-brand">{t("chat.typing")}</span> : t("chat.members", { count: conversation.group.members.length + 1 })}
              </span>
            </span>
          </button>
        ) : (
        <button
          type="button"
          onClick={toggleChatInfo}
          className="flex min-w-0 flex-1 items-center gap-3 rounded-md text-left outline-offset-4"
        >
          <UserAvatar user={conversation.user} size="md" showOnline />
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold">
              {conversation.user.name}
            </span>
            <span className="block h-4 text-xs text-muted-foreground">
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={typing ? "typing" : "status"}
                  initial={{ opacity: 0, y: 3 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -3 }}
                  transition={{ duration: 0.15 }}
                  className={cn("block", typing && "text-brand")}
                >
                  {typing
                    ? t("chat.typing")
                    : peerOnline
                      ? t("chat.online")
                      : t("chat.offline")}
                </motion.span>
              </AnimatePresence>
            </span>
          </span>
        </button>
        )}
        {conversation.saved && <ChatWallpaperPicker compact wallpaper={wallpaper} />}
        <Hint content="Пошук у розмові"><Button variant="ghost" size="icon-sm" aria-label="Пошук у розмові" onClick={() => setToolMode("search")}><Search/></Button></Hint>
        {!visiblePin && <Hint content="Закріплені повідомлення"><Button variant="ghost" size="icon-sm" aria-label="Закріплені повідомлення" onClick={openPins}><Pin/></Button></Hint>}
        {conversation.saved && <ChatLibrary compact conversationId={convId} ownerId={meId}/>}
        {(!conversation.saved || wideChat) && <Button
          ref={infoButtonRef}
          variant="ghost"
          size="icon-sm"
          aria-label={conversation.saved ? "Кліпи поруч" : t("chat.info")}
          aria-pressed={conversation.saved ? sideMode === "clips" : wideChat ? sideMode === "profile" : infoOpen}
          onClick={() => conversation.saved ? setSideMode(mode => mode === "clips" ? "hidden" : "clips") : toggleChatInfo()}
        >
          {conversation.saved ? <Clapperboard/> : <Info />}
        </Button>}
      </div>

      {visiblePin && (
        <div data-chat-pin-bar className="flex h-12 shrink-0 items-center gap-2 px-3 sm:px-4">
          <button type="button" disabled={loadingContext} className="flex h-full min-w-0 flex-1 items-center gap-2.5 rounded-md text-left outline-offset-[-2px] hover:bg-muted/40" onClick={() => {
            setPinCursor((pinIndex + 1) % pins.length)
            void jumpToMessage(visiblePin)
          }}>
            <span aria-hidden="true" className="flex h-8 w-[3px] shrink-0 flex-col gap-px">
              {pins.map((pin, index) => <span key={pin.id} className={cn("min-h-px flex-1 rounded-full", index === pinIndex ? "bg-foreground" : "bg-foreground/20")} />)}
            </span>
            <span className="min-w-0">
              <span className="block text-xs font-semibold">Закріплене повідомлення{pins.length > 1 && ` · ${pinIndex + 1}/${pins.length}`}</span>
              <span key={visiblePin.id} className="chat-pin-preview block truncate text-xs text-muted-foreground">{messageSummary(visiblePin.content, visiblePin.attachments, t("chat.story")) || t("chat.attachment")}</span>
            </span>
          </button>
          <Button variant="ghost" size="icon-sm" aria-label="Усі закріплені повідомлення" title="Усі закріплені повідомлення" onClick={openPins}><List /></Button>
        </div>
      )}
      {historyContext && <div className="flex shrink-0 items-center justify-between gap-2 border-b px-4 py-2 text-xs text-muted-foreground"><span>Фрагмент історії</span><Button variant="ghost" size="sm" disabled={loadingContext} onClick={() => void returnToLatest()}>До останніх повідомлень</Button></div>}
      {outbox && !outbox.online && <div role="status" className="shrink-0 border-b bg-subtle/60 px-4 py-2 text-xs text-muted-foreground">Без інтернету · повідомлення збережуться на цьому пристрої</div>}
      {selectionMode && <div role="toolbar" aria-label="Вибрані повідомлення" className="flex h-12 shrink-0 items-center gap-1 border-b px-3"><span className="min-w-0 flex-1 text-sm font-medium">Вибрано: {selectedMessages.length}</span><Button variant="ghost" size="icon-sm" title="Переслати вибране" aria-label="Переслати вибране" disabled={batchBusy || !selectedMessages.length} onClick={() => setForwardIds(selectedMessages.map(m => m.id))}><Forward/></Button><Button variant="ghost" size="icon-sm" title="Зберегти вибране" aria-label="Зберегти вибране" disabled={batchBusy || !selectedMessages.length} onClick={() => void saveSelection()}><Bookmark/></Button><Button variant="ghost" size="icon-sm" title="Видалити вибране" aria-label="Видалити вибране" disabled={batchBusy || !selectedMessages.length || !selectedMessages.every(canDelete)} onClick={() => void deleteSelection()}><Trash2/></Button><Button variant="ghost" size="icon-sm" title="Скасувати вибір" aria-label="Скасувати вибір" disabled={batchBusy} onClick={() => { setSelectionMode(false); setSelectedIds(new Set()) }}><X/></Button></div>}
      {unreadCount > 0 && firstUnread && <button type="button" className="shrink-0 border-b px-4 py-1.5 text-center text-xs text-muted-foreground hover:bg-subtle hover:text-foreground" onClick={() => { setUnreadMarker(firstUnread.id); void jumpToMessage(firstUnread) }}>До непрочитаних · {unreadCount}</button>}

      <div ref={scrollerRef} data-chat-scroller onWheelCapture={event=>{userScrollUntil.current=performance.now()+1500;if(event.deltaY<0)followLatest.current=false}} onTouchMoveCapture={()=>{userScrollUntil.current=performance.now()+1500}} onPointerDownCapture={()=>{userScrollUntil.current=performance.now()+1500}} onKeyDownCapture={event=>{if(["PageUp","PageDown","Home","End","ArrowUp","ArrowDown"].includes(event.key))userScrollUntil.current=performance.now()+1500}} onScroll={event => { const element = event.currentTarget; const near=element.scrollHeight-element.clientHeight-element.scrollTop<80; setNearLatest(near && !hasMoreAfter && !historyContext); if(near && !hasMoreAfter && !historyContext)followLatest.current=true;else if(performance.now()<userScrollUntil.current)followLatest.current=false; if(performance.now()<userScrollUntil.current) { if(element.scrollTop<80) void loadHistoryPage("before"); else if(near) void loadHistoryPage("after") } }} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-4 sm:px-6">
        <div ref={historyRef} data-chat-history onLoadCapture={scrollToLatest} onLoadedMetadataCapture={scrollToLatest} className="flex min-h-full w-full min-w-0 flex-col justify-end gap-1">
          {hasMoreBefore && <Button variant="ghost" size="sm" className="mx-auto shrink-0" disabled={loadingPage || loadingContext} onClick={() => void loadHistoryPage("before", true)}>{loadingPage ? "Завантаження…" : "Попередні повідомлення"}</Button>}
          <AnimatePresence initial={false}>
          {timeline.map(({ message: m, day, startsDay, grouped: sameSenderAsPrevious }, i) => {
            const mine = m.senderId === meId;
            const grouped = sameSenderAsPrevious && !timeline[i - 1]?.message.systemEvent && m.id !== unreadMarker
            const next = timeline[i + 1]
            const groupedNext = Boolean(next?.grouped && !next.message.systemEvent && next.message.id !== unreadMarker)
            const voiceOnly = !m.content.trim() && !!m.attachments?.length && m.attachments.every(attachment => attachment.kind === "audio")
            const pollMessage = chatPolls.polls.has(m.id)
            const editing = editingId === m.id
            const hasMedia = (m.attachments ?? []).some(attachment => attachment.kind === "image" || attachment.mime.startsWith("video/")) || splitLegacy(m.content).images.length > 0
            const sender = mine
              ? null
              : conversation.group
                ? conversation.group.members.find((u) => u.id === m.senderId)
                : conversation.user;
            const senderAccent = sender?.accentColor;
            const parentId = m.replyTo
            const parent = parentId ? messages.find(message => message.id === parentId) : undefined
            const parentName = parent?.senderId === meId
              ? t("chat.me")
              : conversation.group
                ? conversation.group.members.find(member => member.id === parent?.senderId)?.name
                : parent && conversation.user.name
            const messageTime = (
              <span className="chat-message-time">
                <time dateTime={m.createdAt}>{formatTime(m.createdAt, locale)}{m.editedAt ? ` · ${t("chat.edited")}` : ""}</time>
                {mine && <MessageDelivery message={m} peerReadAt={peerReadAt} showRead={!conversation.saved}/>}
              </span>
            )
            return (
              <motion.div
                key={m.id}
                layout="position"
                initial={false}
                exit={reducedMotion
                  ? { opacity: 0, transition: { duration: 0 } }
                  : { opacity: 0, scale: 0.96, height: 0, overflow: "hidden", transition: { duration: 0.22, ease: "easeOut" } }}
                className="flex flex-col"
              >
              {startsDay && day && <div className="my-4 flex justify-center text-[11px] font-medium text-muted-foreground">
                <time className="rounded-full bg-muted/60 px-3 py-1" dateTime={day.key}>{day.relative === "today" ? t("chat.today") : day.relative === "yesterday" ? t("activity.yesterday") : day.label}</time>
              </div>}
              {m.id === unreadMarker && <div data-unread-divider className="my-3 rounded-full bg-muted/70 px-3 py-1.5 text-center text-xs font-medium">Нові повідомлення</div>}
              {m.systemEvent ? <div data-message-id={m.id} data-receipt-id={!mine ? m.id : undefined} data-receipt-at={!mine ? m.createdAt : undefined} className="my-3 px-8 text-center text-xs text-muted-foreground">{m.content}</div> : <>
              <motion.div
                data-message-id={m.id}
                data-receipt-id={!mine && !m.delivery ? m.id : undefined}
                data-receipt-at={!mine && !m.delivery ? m.createdAt : undefined}
                data-highlighted={highlight === m.id ? "true" : undefined}
                data-message-selected={selectionMode && selectedIds.has(m.id) ? "true" : undefined}
                onClickCapture={event => { if (selectionMode && !(event.target as HTMLElement).closest("[data-message-select]")) { event.preventDefault(); event.stopPropagation(); toggleSelected(m) } }}
                layout="position"
                initial={
                  !reducedMotion && (m.id.startsWith("local-") || (!mine && !historyContext && Date.parse(m.createdAt) > initialLatestAt))
                    ? { opacity: 0, y: 5 }
                    : false
                }
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: reducedMotion ? 0 : 0.22, ease: [0.22, 1, 0.36, 1] }}
                className={cn(
                  "flex gap-2",
                  selectionMode && "relative pl-8",
                  mine ? "justify-end" : "justify-start",
                  !grouped && !startsDay && i > 0 && "mt-1.5",
                )}
              >
                {selectionMode && <label data-message-select className="chat-message-select absolute top-1/2 -left-1 grid size-8 -translate-y-1/2 cursor-pointer place-items-center">
                  <input type="checkbox" checked={selectedIds.has(m.id)} disabled={batchBusy || Boolean(m.delivery)} onChange={() => toggleSelected(m)} aria-label={`Вибрати повідомлення ${formatTime(m.createdAt, locale)}`} className="absolute inset-0 m-0 size-full cursor-pointer opacity-0 disabled:cursor-default"/>
                  <span aria-hidden="true" className="chat-selection-ring pointer-events-none grid size-5 place-items-center rounded-full border"><Check className="size-3.5"/></span>
                </label>}
                {!mine && (
                  <span className="w-7 shrink-0" aria-hidden />
                )}
                <div
                  className={cn(
                    "chat-message-column flex min-w-0 max-w-[min(82%,36rem)] flex-col",
                    mine ? "items-end" : "items-start",
                  )}
                >
                  {!mine && !grouped && sender && (
                    <span className="mb-0.5 px-1 text-xs font-medium text-muted-foreground">
                      {sender.name}
                    </span>
                  )}
                  <div className="relative max-w-full" data-message-anchor>
                  {!mine && !groupedNext && sender && <Link data-message-avatar href={`/${sender.username}`} aria-label={`Профіль ${sender.name}`} className={cn("absolute -left-9 block size-7 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring", voiceOnly ? "bottom-[18px]" : "bottom-0")}><UserAvatar user={sender} size="sm" /></Link>}
                  <MessageGesture
                    disabled={editing || selectionMode}
                    onHold={()=>setActionMessage(m)} onReply={()=>replyToMessage(m)}
                    style={!voiceOnly && !pollMessage && senderAccent && isHexColor(senderAccent)
                      ? { "--chat-sender-accent": senderAccent } as React.CSSProperties
                      : undefined}
                    className={cn(
                      "chat-bubble group/msg relative min-w-0 max-w-full text-[15px] leading-[1.32] [overflow-wrap:anywhere]",
                      voiceOnly ? "chat-voice-shell" : pollMessage ? "chat-poll-shell px-3 py-2" : hasMedia ? "chat-bubble-media p-1" : "px-2.5 py-1",
                      !voiceOnly && !pollMessage && (mine ? "chat-glass chat-glass-out" : "chat-glass chat-glass-in"),
                      highlight === m.id && "ring-2 ring-ring ring-offset-2 ring-offset-background",
                      grouped && "chat-group-prev",
                      groupedNext && "chat-group-next",
                    )}
                  >
                  {m.forwardedFrom && <Link href={`/${m.forwardedFrom.username}`} className="mb-1.5 flex items-center gap-1 text-xs text-muted-foreground hover:underline"><Forward className="size-3"/>Переслано від {m.forwardedFrom.name}</Link>}
                  {parentId && (
                    <button
                      type="button"
                      disabled={loadingContext || selectionMode}
                      title={t("chat.jumpToOriginal")}
                      onClick={() => void jumpToMessage({ id: parentId })}
                      className="mb-1 block w-full min-w-0 rounded-md border-l-2 border-foreground/35 bg-foreground/8 px-1.5 py-0.5 text-left text-[11px] leading-tight hover:bg-foreground/15 focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {parentName && <span className="block truncate font-semibold">{parentName}</span>}
                      <span className="block truncate text-muted-foreground">
                        {parent ? messageSummary(parent.content, parent.attachments, t("chat.story")).slice(0, 90) || t("chat.attachment") : t("chat.jumpToOriginal")}
                      </span>
                    </button>
                  )}
                  {editing ? (
                    <div className="flex min-w-[13rem] flex-col gap-1.5">
                      <PostTextEditor
                        compact
                        value={editText}
                        onValueChange={setEditText}
                        onKeyDown={(e) => {
                          if (!e.nativeEvent.isComposing && e.key === "Enter" && !e.shiftKey) {
                            e.preventDefault();
                            void submitEdit(m);
                          }
                          if (e.key === "Escape") cancelEdit();
                        }}
                        rows={2}
                        maxLength={4000}
                        autoFocus
                        className="w-full resize-none rounded-lg border bg-background px-2 py-1.5 text-[14.5px] text-foreground outline-none focus:border-ring"
                      />
                      <div className="flex justify-end gap-1">
                        <button
                          type="button"
                          aria-label={t("chat.cancel")}
                          onClick={cancelEdit}
                          className="grid size-7 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
                        >
                          <X className="size-4" />
                        </button>
                        <button
                          type="button"
                          aria-label={t("chat.save")}
                          disabled={savingEdit}
                          onClick={() => void submitEdit(m)}
                          className="grid size-7 place-items-center rounded-full bg-foreground text-background hover:opacity-90 disabled:opacity-50"
                        >
                          <Check className="size-4" />
                        </button>
                      </div>
                    </div>
                  ) : pollMessage ? <ChatPoll id={m.id} meId={meId} revision={chatPolls.revision}/> : (
                    <MessageBody
                      content={m.content}
                      attachments={m.attachments}
                      urls={urls}
                      mine={mine}
                      audioRoutes={audioRoutes}
                      footer={messageTime}
                      onOpenStory={(story) => void openStory(story)}
                    />
                  )}
                  {(editing || pollMessage) && messageTime}
                  {m.delivery && m.delivery !== "sending" && <div className="mt-1 flex max-w-64 flex-wrap items-center justify-end gap-2 text-[10px]">{m.delivery === "failed" && <button type="button" className="underline underline-offset-2" onClick={() => void outbox?.retry(m.id.slice(6))}>Повторити</button>}<button type="button" className="underline underline-offset-2" onClick={() => void outbox?.cancel(m.id.slice(6))}>Скасувати</button></div>}

                  <span
                    className={cn(
                      "message-hover-actions absolute -top-3 hidden gap-0.5 rounded-full border bg-background p-0.5 shadow-sm opacity-0 transition-opacity md:flex md:group-hover/msg:opacity-100 md:group-focus-within/msg:opacity-100",
                      mine ? "right-1" : "left-1",
                      selectionMode && "invisible",
                    )}
                  >
                    <Hint content="Дії з повідомленням"><button type="button" aria-label="Дії з повідомленням" onClick={() => setActionMessage(m)} className="grid size-6 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"><MoreHorizontal className="size-3.5"/></button></Hint>
                    <button
                      type="button"
                      aria-label={t("chat.react")}
                      onClick={() => setPickerFor((v) => (v === m.id ? null : m.id))}
                      className="grid size-6 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
                    >
                      <SmilePlus className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={t("chat.reply")}
                      onClick={() => replyToMessage(m)}
                      className="grid size-6 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
                    >
                      <CornerUpLeft className="size-3.5" />
                    </button>
                    {m.senderId === meId && !pollMessage && m.content.trim() && !m.id.startsWith("local-") && (
                      <button
                        type="button"
                        aria-label={t("chat.edit")}
                        onClick={() => beginEdit(m)}
                        className="grid size-6 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
                      >
                        <Pencil className="size-3.5" />
                      </button>
                    )}
                    {canDelete(m) && (
                      <button
                        type="button"
                        aria-label={t("chat.delete")}
                        onClick={() => void removeMessage(m)}
                        className="grid size-6 place-items-center rounded-full text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    )}
                  </span>

                  {pickerFor === m.id && (
                    <span
                      className={cn(
                        "message-hover-actions absolute -top-11 z-10 hidden gap-0.5 rounded-full border bg-background px-1.5 py-1 shadow-lg md:flex",
                        mine ? "right-1" : "left-1",
                      )}
                    >
                      {REACTIONS.map((em) => (
                        <button
                          key={em}
                          type="button"
                          onClick={() => toggleReaction(m, em)}
                          className="grid size-7 place-items-center rounded-full text-base transition-transform hover:scale-125"
                        >
                          {em}
                        </button>
                      ))}
                    </span>
                  )}
                </MessageGesture>
                </div>
                {(reactions[m.id]?.length ?? 0) > 0 && (
                  <div className={cn("mt-1 flex flex-wrap gap-1", mine && "justify-end")}>
                    {reactions[m.id].map((r) => (
                      <button
                        key={`${r.emoji}:${reactionPulses[`${m.id}:${r.emoji}`] ?? 0}`}
                        type="button"
                        onClick={() => toggleReaction(m, r.emoji)}
                        aria-pressed={r.mine}
                        className={cn(
                          "inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[11px] tabular transition-colors",
                          r.mine ? "border-brand/60 bg-brand/10" : "bg-background hover:bg-subtle",
                          reactionPulses[`${m.id}:${r.emoji}`] && "chat-reaction-live",
                        )}
                      >
                        {r.emoji} {r.count}
                      </button>
                    ))}
                  </div>
                )}
                </div>
              </motion.div>
              </>}
              </motion.div>
            );
          })}
          </AnimatePresence>
          {hasMoreAfter && <Button variant="ghost" size="sm" className="mx-auto shrink-0" disabled={loadingPage || loadingContext} onClick={() => void loadHistoryPage("after", true)}>{loadingPage ? "Завантаження…" : "Новіші повідомлення"}</Button>}
          <AnimatePresence>
            {typing && (
              <motion.div
                initial={reducedMotion?false:{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{duration:reducedMotion?0:.2}}
                className="mt-2.5 flex items-end gap-2"
              >
                {typingUser && <UserAvatar user={typingUser} size="sm" className="size-7 shrink-0" />}
                <TypingIndicator label={typingUser ? `${typingUser.name}: ${t("chat.typing")}` : t("chat.typing")}/>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {(!nearLatest || hasMoreAfter || historyContext) && <div className="pointer-events-none relative z-10 h-0 shrink-0"><Button variant="secondary" size="sm" aria-label={unreadCount ? t("chat.jumpUnread", { count: unreadCount }) : t("chat.jumpLatest")} title={unreadCount ? t("chat.jumpUnread", { count: unreadCount }) : t("chat.jumpLatest")} className="pointer-events-auto absolute right-4 bottom-3 rounded-full shadow-sm" disabled={loadingContext} onClick={jumpToLatest}><ArrowDown/>{unreadCount > 0 && <span aria-hidden="true" className="min-w-4 tabular-nums">{unreadCount}</span>}</Button></div>}

      {blocked ? (
        <div className="shrink-0 border-t p-4 text-center text-sm text-muted-foreground">
          {t("chat.blockedNotice", { username: conversation.user.username })}{" "}
          <button
            onClick={() => block(conversation.user, false)}
            className="font-medium text-foreground underline-offset-4 hover:underline"
          >
            {t("chat.unblock")}
          </button>
        </div>
      ) : (
        <form
          data-chat-compose-shell
          hidden={selectionMode}
          data-dragging={dragging || undefined}
          data-drop-label={t("chat.dropFiles")}
          onDragOver={(e) => {
            if (!Array.from(e.dataTransfer.types).includes("Files")) return
            e.preventDefault()
            e.dataTransfer.dropEffect = "copy"
            if (!dragging) setDragging(true)
          }}
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false)
          }}
          onDrop={(e) => {
            const files = Array.from(e.dataTransfer.files)
            if (!files.length) return
            e.preventDefault()
            setDragging(false)
            addFiles(files)
          }}
          onSubmit={(e) => {
            e.preventDefault();
            void send();
          }}
          className="shrink-0 border-t p-3"
        >
          <fieldset aria-busy={sending} className="min-w-0">
          {replyTo && (
            <div className="mb-2 flex w-full min-w-0 items-center gap-2 rounded-lg border bg-subtle px-3 py-1.5 text-xs">
              <CornerUpLeft className="size-3.5 shrink-0 text-muted-foreground" />
              <span className="min-w-0 flex-1 truncate text-muted-foreground">
                {t("chat.replying")} {replyTo.senderId === meId ? t("chat.yourself") : conversation.group?.members.find((u) => u.id === replyTo.senderId)?.name ?? conversation.user.name}:{" "}
                {messageSummary(replyTo.content, replyTo.attachments, t("chat.story")).slice(0, 90) || t("chat.attachment")}
              </span>
              <button type="button" aria-label={t("chat.cancelReply")} onClick={() => setReplyTo(null)} className="grid size-8 shrink-0 place-items-center rounded-md hover:bg-muted">
                <X className="size-3.5" />
              </button>
            </div>
          )}
          {localFiles.length > 0 && (
            <div className="chat-attachment-previews mb-2 flex w-full min-w-0 flex-wrap gap-2">
              {localFiles.map(file => {
                const url = localUrls[file.id]
                const kind = chatPreviewKind(file.type)
                return (
                  <div key={file.id} className={cn("chat-attachment-preview", kind === "image" && url && "chat-attachment-preview-media")}>
                    {kind === "image" && url ? (
                      // eslint-disable-next-line @next/next/no-img-element -- локальне прев'ю з object URL
                      <img src={url} alt={file.name} />
                    ) : kind === "video" && url ? (
                      <video src={url} muted preload="metadata" aria-label={file.name} />
                    ) : kind === "audio" ? <AudioFilePreview blob={file.blob} name={file.name} /> : (
                      <span className="chat-attachment-preview-icon">
                        {kind === "video" ? <Clapperboard className="size-5" /> : <FileText className="size-5" />}
                      </span>
                    )}
                    <span className="chat-attachment-preview-name">{file.name} · {formatBytes(file.blob.size)}</span>
                    <button type="button" aria-label={t("chat.removeAttachment")} onClick={() => setLocalFiles(rows => rows.filter(row => row.id !== file.id))} className="chat-attachment-preview-remove"><X className="size-3" /></button>
                  </div>
                )
              })}
            </div>
          )}
          <div ref={composerRef} data-chat-composer className="relative flex w-full min-w-0 items-end border transition-colors focus-within:border-ring">
            {!recording && mentions.menu}
            {recording ? (
              <div className="flex min-h-8 flex-1 items-center gap-3 py-1 text-sm">
                <span className="relative flex size-2.5">
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-destructive/60" />
                  <span className="relative inline-flex size-2.5 rounded-full bg-destructive" />
                </span>
                <span className="font-mono tabular">{formatVoice(recSeconds)}</span>
                <span className="text-muted-foreground">{t("chat.recording")}</span>
                <span className="ml-auto flex items-center gap-1">
                  <Button type="button" variant="ghost" size="icon-sm" aria-label={t("chat.cancelRecording")} className="rounded-lg text-destructive" onClick={cancelRecording}>
                    <Trash2 />
                  </Button>
                  <Button type="button" size="icon-sm" aria-label={t("chat.sendVoice")} className="rounded-lg" onClick={sendRecording}>
                    <ArrowUp />
                  </Button>
                </span>
              </div>
            ) : (
              <>
                <DropdownMenu><DropdownMenuTrigger asChild><Button type="button" variant="ghost" size="icon-sm" aria-label={t("chat.attach")} className="rounded-lg" disabled={sending || !draftReady}><Paperclip/></Button></DropdownMenuTrigger><DropdownMenuContent side="top" align="start">
                  <DropdownMenuItem disabled={localFiles.length >= 10} onSelect={() => fileRef.current?.click()}><Paperclip/>{t("chat.attach")}</DropdownMenuItem>
                  <DropdownMenuItem disabled={localFiles.length >= 10} onSelect={() => gifRef.current?.click()}><span className="grid size-4 place-items-center text-[9px] font-bold" aria-hidden>GIF</span>{t("media.addGif")}</DropdownMenuItem>
                  {conversation.group && <DropdownMenuItem disabled={isMockMode} onSelect={() => setPollOpen(true)}><ListChecks/>Створити опитування</DropdownMenuItem>}
                </DropdownMenuContent></DropdownMenu>
                <input ref={fileRef} type="file" multiple hidden disabled={!draftReady} onChange={onPickFile} />
                <input ref={gifRef} type="file" accept="image/gif,.gif" multiple hidden disabled={!draftReady} onChange={onPickFile} />
                <PostTextEditor
                  compact
                  value={text}
                  onValueChange={onType}
                  maxLength={4000}
                  onSelect={() => mentions.update(text)}
                  onKeyDown={(e) => {
                    if (mentions.onKeyDown(e)) return
                    if (!e.nativeEvent.isComposing && e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      void send();
                    }
                  }}
                  rows={1}
                  disabled={!draftReady}
                  placeholder={t("chat.messagePlaceholder")}
                  aria-label={t("chat.messageAria")}
                  className="field-sizing-content max-h-40 min-h-8 min-w-0 flex-1 resize-none self-center bg-transparent py-1.5 text-sm outline-none placeholder:text-muted-foreground"
                />
                <EmojiPicker onPick={(e) => setText((t) => t + e)} onGif={file => addFiles([file])} onGifUpload={() => gifRef.current?.click()} />
                <Button
                  type={showSend ? "submit" : "button"}
                  size="icon"
                  data-chat-composer-action={showSend ? "send" : "voice"}
                  disabled={sending || !draftReady}
                  onClick={showSend ? undefined : startRecording}
                  onPointerDown={event => { if (showSend && event.button === 0) event.preventDefault() }}
                  aria-label={t(showSend ? "chat.send" : "chat.recordVoice")}
                >
                  {showSend ? <ArrowUp className="size-5" /> : <Mic className="size-5" />}
                </Button>
              </>
            )}
          </div>
          </fieldset>
        </form>
      )}
    </div>
      <MessageActions message={actionMessage} canEdit={Boolean(actionMessage&&!chatPolls.polls.has(actionMessage.id)&&actionMessage.senderId===meId&&actionMessage.content.trim()&&!actionMessage.id.startsWith("local-"))} canDelete={Boolean(actionMessage&&canDelete(actionMessage))}
        onSelect={() => { if (actionMessage && !actionMessage.delivery) { setSelectionMode(true); setSelectedIds(new Set([actionMessage.id])) } }} onForward={() => { if (actionMessage && !actionMessage.delivery) setForwardIds([actionMessage.id]) }}
        onClose={()=>setActionMessage(null)} onReply={()=>{if(actionMessage)replyToMessage(actionMessage)}} onEdit={()=>{if(actionMessage)beginEdit(actionMessage)}} onDelete={()=>{if(actionMessage)void removeMessage(actionMessage)}} onReact={emoji=>{if(actionMessage)toggleReaction(actionMessage,emoji)}} canPin={canPin} pinned={Boolean(actionMessage && pins.some(pin => pin.id === actionMessage.id))} onPin={()=>{if(actionMessage)void pinMessage(actionMessage,!pins.some(pin=>pin.id===actionMessage.id))}} onSave={!conversation.saved ? ()=>{if(actionMessage)void saveMessage(actionMessage)} : undefined} onRetry={()=>{if(actionMessage)void outbox?.retry(actionMessage.id.slice(6))}} onCancelPending={()=>{if(actionMessage)void outbox?.cancel(actionMessage.id.slice(6))}} />
      <ChatToolsDialog mode={toolMode} onClose={()=>setToolMode(null)} conversation={conversation} conversationId={convId} meId={meId} pins={pins} pinsError={pinsError} canPin={canPin} onJump={message=>void jumpToMessage(message)} onUnpin={message=>void pinMessage(message,false)}/>
      <ForwardMessagesDialog ids={forwardIds} sourceId={convId} ownerId={meId} conversations={conversations} onClose={() => setForwardIds([])} onComplete={result => { finishBatch(result, "Переслано"); setForwardIds(result.failed.map(item => item.id)) }}/>
      {wideChat && sideMode !== "hidden" && <ChatSidePanel mode={sideMode} onModeChange={mode => { setSideMode(mode); if (mode === "hidden") infoButtonRef.current?.focus() }} conversation={conversation} convId={convId} messages={messages} meId={meId} blocked={blocked} wallpaper={wallpaper}/>}
      <AnimatePresence initial={false}>
      {!wideChat && infoOpen && (
        <motion.div
          key="chat-info"
          data-chat-info-overlay
          className="absolute inset-0 z-20 min-w-0 bg-background md:static md:w-80 md:shrink-0"
          initial={reducedMotion ? false : { opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          exit={reducedMotion ? { transition: { duration: 0 } } : { opacity: 0, x: 24 }}
          transition={{ duration: reducedMotion ? 0 : 0.22, ease: [0.22, 1, 0.36, 1] }}
        >
        <ChatInfoPanel
          conversation={conversation}
          convId={convId}
          messages={messages}
          meId={meId}
          blocked={blocked}
          wallpaper={wallpaper}
          onClose={() => { setInfoOpen(false); infoButtonRef.current?.focus() }}
        />
        </motion.div>
      )}
      </AnimatePresence>
      {pollOpen && <CreateChatPoll open onClose={() => setPollOpen(false)} conversationId={convId} onCreated={() => { chatPolls.refresh(); void returnToLatest() }}/>}
      {storyPeek &&
        (storyPeek.group ? (
          <StoryViewer
            groups={[storyPeek.group]}
            startIndex={0}
            onClose={() => setStoryPeek(null)}
            onDeleted={() => setStoryPeek(null)}
          />
        ) : (
          <StorySnapshotViewer
            story={storyPeek.story}
            loading={storyPeek.loading}
            unavailable={storyPeek.unavailable}
            onClose={() => setStoryPeek(null)}
          />
        ))}
    </div>
  );
}

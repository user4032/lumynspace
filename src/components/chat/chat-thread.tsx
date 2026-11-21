"use client";

import { PostTextEditor } from "@/components/post-text-editor"

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { uploadChatFile, useSignedUrls, formatBytes } from "@/lib/chat-files"
import { requestFingerprint } from "@/lib/post-request"
import { formatVoice, messageSummary, splitLegacy } from "./message-body"
import { TypingIndicator } from "./typing-indicator"
import { MessageBody } from "./message-body"
import { StorySnapshotViewer } from "./story-reply"
import { StoryViewer } from "@/components/stories/story-viewer"
import { ChatInfoPanel } from "./chat-info-panel"
import { ChatSidePanel, useWideChat } from "./chat-side-panel"
import { clearSubmittedPrefix } from "@/lib/chat-composer"
import { EmojiPicker } from "@/components/ui/emoji-picker"
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowLeft,
  ArrowUp,
  Check,
  CornerUpLeft,
  FileText,
  Info,
  Mic,
  Paperclip,
  Pencil,
  SmilePlus,
  Trash2,
  Users2,
  X,
} from "lucide-react";
import type { ChatAttachment, ChatStorySnapshot, Conversation, Message, StoryGroup } from "@/types";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/user-avatar";
import { deleteMessage, editMessage, markConversationRead, reactMessage, sendMessage, startDirectConversation } from "@/lib/actions/social";
import { confirm } from "@/components/ui/confirm-dialog"
import { getStoryThread } from "@/lib/actions/stories";
import type { MessageReaction } from "@/types";
import { useRealtime, useTypingChannel } from "@/hooks/useRealtime";
import { useNow } from "@/hooks/useNow";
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
import { useI18n } from "@/lib/i18n/context";

const MOCK_REPLIES = [
  "Ага, бачу 👀",
  "Класно виходить! Покажеш ще мобільну версію?",
  "Супер, дякую 🙌",
  "Давай завтра созвонимось і все обговоримо",
];

const REACTIONS = ["👍", "❤️", "😂", "🔥", "😢", "🎉"] as const;

export function ChatThread({ conversation }: { conversation: Conversation }) {
  const { t, locale } = useI18n();
  const reducedMotion=useReducedMotion()
  const [initialMessageIds]=useState(()=>new Set(conversation.messages.map(message=>message.id)))
  const [messages, setMessages] = useState<Message[]>(conversation.messages);
  const now = useNow();
  const timeline = useMemo(() => buildChatTimeline(messages, now, locale), [messages, now, locale]);
  const [text, setText] = useState("");
  const [uploading, setUploading] = useState(false)
  const [pending, setPending] = useState<ChatAttachment[]>([])
  const [sending, setSending] = useState(false)
  const sendingRef = useRef(false)
  const sendRequest = useRef<{ id: string; signature: string } | null>(null)
  const [reactions, setReactions] = useState<Record<string, MessageReaction[]>>({})
  const [pickerFor, setPickerFor] = useState<string | null>(null)
  const [replyTo, setReplyTo] = useState<Message | null>(null)
  const [actionMessage,setActionMessage] = useState<Message|null>(null)
  const composerRef = useRef<HTMLDivElement>(null)
  const replyToMessage = (message:Message) => {setReplyTo(message);composerRef.current?.querySelector("textarea")?.focus()}
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editText, setEditText] = useState("")
  const [savingEdit, setSavingEdit] = useState(false)
  const [infoOpen, setInfoOpen] = useState(false)
  const wideChat = useWideChat()
  const [sideMode, setSideMode] = useState<"profile" | "clips" | "hidden">("profile")
  const infoButtonRef = useRef<HTMLButtonElement>(null)
  const [storyPeek, setStoryPeek] = useState<{
    story: ChatStorySnapshot
    group: StoryGroup | null
    loading: boolean
    unavailable: boolean
  } | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const [typing, setTyping] = useState(false);
  const historyRef = useRef<HTMLDivElement>(null)
  const scrollerRef = useRef<HTMLDivElement>(null)
  const followLatest = useRef(true)
  const scrollToLatest = useCallback(() => {
    const scroller = scrollerRef.current
    if (scroller && followLatest.current) scroller.scrollTop = scroller.scrollHeight
  }, [])
  const replyIdx = useRef(0);
  const blocked = useViewer((s) => s.blocked.includes(conversation.user.id));
  const { block } = useModeration();
  const router = useRouter();
  const me = useMe();
  const meId = isMockMode ? currentUser.id : me.id;
  const [convId, setConvId] = useState(conversation.id);
  const isSaved = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(convId);

  useEffect(() => {
    if (!isMockMode && isSaved && conversation.unread > 0) void markConversationRead(convId);
  }, [convId, isSaved, conversation.unread]);

  useEffect(() => {
    scrollToLatest()
  }, [messages.length, typing, scrollToLatest]);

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
  }>({
    table: "messages",
    filter: `conversation_id=eq.${convId}`,
    enabled: !isMockMode && isSaved,
    onInsert: (row) => {
      const incoming: Message = {
        id: row.id,
        senderId: row.sender_id,
        content: row.content,
        createdAt: row.created_at,
        editedAt: row.edited_at ?? null,
        attachments: row.attachments ?? [],
      };
      setMessages((m) => {
        if (m.some((x) => x.id === row.id)) return m;
        const localIdx = m.findIndex((x) => x.id.startsWith("local-") && x.senderId === row.sender_id && x.content === row.content && (x.attachments?.length ?? 0) === (row.attachments?.length ?? 0));
        if (localIdx >= 0) return m.map((x, i) => (i === localIdx ? incoming : x));
        return [...m, incoming];
      });
      if (row.sender_id !== meId) {
        setTyping(false);
        void markConversationRead(convId);
      }
    },
    onUpdate: (row) => {
      setMessages((list) =>
        list.map((m) =>
          m.id === row.id
            ? { ...m, content: row.content, editedAt: row.edited_at ?? null }
            : m,
        ),
      );
    },
    onDelete: (old) => {
      if (!old.id) return;
      setMessages((list) => list.filter((m) => m.id !== old.id));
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
  const notifyTyping = useTypingChannel(isSaved && !isMockMode ? convId : "", meId, () => {
    setTyping(true);
    if (typingTimer.current) clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => setTyping(false), 3000);
  });
  const onType = (value: string) => {
    setText(value);
    if (isMockMode || !isSaved || !value) return;
    const t = performance.now();
    if (t - lastTypingSent.current > 2000) {
      lastTypingSent.current = t;
      notifyTyping();
    }
  };
  const ensureConversation = async (): Promise<string | null> => {
    if (isMockMode || isSaved) return convId;
    const started = await startDirectConversation(conversation.user.id);
    if (!started.ok || !started.data) {
      toast.error(started.ok ? t("chat.startFailed") : started.error);
      return null;
    }
    setConvId(started.data);
    return started.data;
  };
  const onPickFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []).slice(0, 10 - pending.length);
    e.target.value = "";
    if (!files.length) return;
    if (isMockMode) return toast(t("chat.voiceSupabaseOnly"));
    setUploading(true);
    const target = await ensureConversation();
    if (target) {
      for (const file of files) {
        const res = await uploadChatFile(target, file);
        if (res.ok) setPending((p) => [...p, res.attachment]);
        else toast.error(`${file.name}: ${res.error}`);
      }
    }
    setUploading(false);
  };
  const pendingUrls = useSignedUrls(pending);
  const msgUrls = useSignedUrls(messages.flatMap((m) => m.attachments ?? []));
  const urls = { ...msgUrls, ...pendingUrls };

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase || isMockMode) return;
    const ids = messages.slice(-100).map((m) => m.id).filter((id) => !id.startsWith("local-"));
    if (!ids.length) return;
    let cancelled = false;
    void supabase
      .from("message_reactions")
      .select("message_id, user_id, emoji")
      .in("message_id", ids)
      .limit(1000)
      .then((res: { data: unknown }) => {
        const rows = (res.data as { message_id: string; user_id: string; emoji: string }[] | null) ?? [];
        if (cancelled) return;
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
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- вантажимо при зміні кількості повідомлень
  }, [messages.length, convId, meId]);

  const toggleReaction = (m: Message, emoji: string) => {
    const list = reactions[m.id] ?? [];
    const existing = list.find((r) => r.emoji === emoji);
    const on = !existing?.mine;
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
  const beginEdit = (m: Message) => {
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
  const recSecondsRef = useRef(0)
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
      const mime = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"].find((m) => MediaRecorder.isTypeSupported(m))
      const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined)
      chunksRef.current = []
      rec.ondataavailable = (e) => e.data.size && chunksRef.current.push(e.data)
      rec.onstop = () => stream.getTracks().forEach((t) => t.stop())
      recorderRef.current = rec
      rec.start(250)
      setRecording(true)
      setRecSeconds(0)
      recSecondsRef.current = 0
      recTimer.current = setInterval(() => {
        const seconds = Math.min(recSecondsRef.current + 1, 120)
        recSecondsRef.current = seconds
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
    const seconds = recSecondsRef.current
    const chunks = chunksRef.current
    const willSend = shouldSend && seconds >= 1 && chunks.length > 0
    await new Promise<void>((resolve) => {
      rec.addEventListener("stop", () => resolve(), { once: true })
      rec.stop()
    })
    teardownRecording()
    if (!willSend) return
    const type = chunks[0]?.type || "audio/webm"
    const ext = type.includes("mp4") ? "m4a" : "webm"
    const file = new File(chunks, `voice.${ext}`, { type })
    setUploading(true)
    try {
      const target = await ensureConversation()
      if (!target) return
      const res = await uploadChatFile(target, file, { duration: seconds })
      if (res.ok) await send([res.attachment], target)
      else toast.error(res.error)
    } catch {
      toast.error(t("chat.voiceSendFailed"))
    } finally {
      setUploading(false)
    }
  }
  const sendRecording = () => void finalizeRecording(true)
  const cancelRecording = () => void finalizeRecording(false)

  const send = async (voiceAttachments?: ChatAttachment[], preparedConversationId?: string) => {
    if (sendingRef.current || (!voiceAttachments && uploading)) return
    const content = voiceAttachments ? "" : text.trim();
    const submittedText = text
    const attachments = voiceAttachments ?? pending;
    if (!content && !attachments.length) return;
    const signature = requestFingerprint({ content, attachments, reply: replyTo?.id ?? null })
    if (sendRequest.current?.signature !== signature) sendRequest.current = { id: crypto.randomUUID(), signature }
    const requestId = sendRequest.current.id
    sendingRef.current = true
    followLatest.current = true
    setSending(true)
    if (!voiceAttachments) composerRef.current?.querySelector("textarea")?.focus({ preventScroll: true })
    const mine: Message = {
      id: `local-${crypto.randomUUID()}`,
      senderId: meId,
      content,
      createdAt: nowISO(),
      attachments,
      replyTo: replyTo?.id ?? null,
    };
    const reply = replyTo?.id ?? null;
    setMessages((m) => [...m, mine]);
    try {
    let target = preparedConversationId ?? convId;
    if (!preparedConversationId && !isMockMode && !isSaved) {
      const started = await startDirectConversation(conversation.user.id);
      if (!started.ok || !started.data) {
        setMessages((m) => m.filter((x) => x.id !== mine.id));
        if (voiceAttachments) setPending((p) => [...p, ...attachments]);
        toast.error(started.ok ? t("chat.startFailed") : started.error);
        return;
      }
      target = started.data;
      setConvId(target);
    }
    const res = await sendMessage(target, content, attachments, reply, undefined, requestId);
    if (!res.ok) {
      setMessages((m) => m.filter((x) => x.id !== mine.id));
      if (voiceAttachments) setPending((p) => [...p, ...attachments]);
      else setPending(attachments);
      toast.error(res.error);
      return;
    }
    if (!voiceAttachments) {
      setText(current => clearSubmittedPrefix(current, submittedText))
      setPending(current => current.filter(item => !attachments.some(sent => sent.path === item.path)))
    }
    setReplyTo(current => current?.id === reply ? null : current)
    sendRequest.current = null
    const savedId = res.data;
    if (savedId)
      setMessages((m) =>
        m.some((x) => x.id === savedId) ? m.filter((x) => x.id !== mine.id) : m.map((x) => (x.id === mine.id ? { ...x, id: savedId } : x)),
      );
    if (target !== conversation.id) router.replace(`/messages/${target}`);

    if (res.ok && res.mock) {
      setTimeout(() => setTyping(true), 700);
      setTimeout(() => {
        setTyping(false);
        const reply = MOCK_REPLIES[replyIdx.current++ % MOCK_REPLIES.length];
        setMessages((m) => [
          ...m,
          {
            id: `local-${crypto.randomUUID()}`,
            senderId: conversation.user.id,
            content: reply,
            createdAt: nowISO(),
          },
        ]);
      }, 2300);
    }
    } catch {
      setMessages(m => m.filter(x => x.id !== mine.id))
      if (voiceAttachments) setPending(p => [...p, ...attachments.filter(a => !p.some(existing => existing.path === a.path))])
      toast.error("Не вдалося підтвердити надсилання. Текст і вкладення залишились — спробуйте ще раз.")
    } finally { sendingRef.current = false; setSending(false) }
  };

  return (
    <div data-chat-thread className="relative flex h-full min-h-0 min-w-0">
    <div className="flex h-full min-w-0 flex-1 flex-col">
      <div className="flex h-14 shrink-0 items-center gap-3 border-b px-3 sm:px-4">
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
        {conversation.group ? (
          <button
            type="button"
            onClick={() => setInfoOpen((v) => !v)}
            className="flex min-w-0 flex-1 items-center gap-3 rounded-md px-1 py-0.5 text-left transition-colors hover:bg-subtle/60"
          >
            <span className="grid size-8 shrink-0 place-items-center rounded-full border bg-subtle">
              <Users2 className="size-4 text-muted-foreground" />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold">{conversation.group.title}</span>
              <span className="block text-xs text-muted-foreground">
                {typing ? <span className="text-brand">{t("chat.typing")}</span> : t("chat.members", { count: conversation.group.members.length + 1 })}
              </span>
            </span>
          </button>
        ) : (
        <Link
          href={`/${conversation.user.username}`}
          className="flex min-w-0 flex-1 items-center gap-3"
        >
          <UserAvatar user={conversation.user} size="md" showOnline />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">
              {conversation.user.name}
            </p>
            <p className="h-4 text-xs text-muted-foreground">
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
                    : conversation.user.online
                      ? t("chat.online")
                      : `@${conversation.user.username}`}
                </motion.span>
              </AnimatePresence>
            </p>
          </div>
        </Link>
        )}
        <Button
          ref={infoButtonRef}
          variant="ghost"
          size="icon-sm"
          aria-label={t("chat.info")}
          aria-pressed={wideChat ? sideMode === "profile" : infoOpen}
          onClick={() => wideChat ? setSideMode(mode => mode === "profile" ? "clips" : "profile") : setInfoOpen(value => !value)}
        >
          <Info />
        </Button>
      </div>

      <div ref={scrollerRef} data-chat-scroller onScroll={event => { const element = event.currentTarget; followLatest.current = element.scrollHeight - element.clientHeight - element.scrollTop < 80 }} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-4 sm:px-6">
        <div ref={historyRef} data-chat-history onLoadCapture={scrollToLatest} onLoadedMetadataCapture={scrollToLatest} className="flex min-h-full w-full min-w-0 flex-col justify-end gap-1">
          {timeline.map(({ message: m, day, startsDay, grouped }, i) => {
            const mine = m.senderId === meId;
            const hasMedia = (m.attachments ?? []).some(attachment => attachment.kind === "image" || attachment.mime.startsWith("video/")) || splitLegacy(m.content).images.length > 0
            const sender = mine
              ? null
              : conversation.group?.members.find((u) => u.id === m.senderId) ?? conversation.user;
            return (
              <Fragment key={m.id}>
              {startsDay && day && <div className="my-4 flex justify-center text-[11px] font-medium text-muted-foreground">
                <time className="rounded-full bg-muted/60 px-3 py-1" dateTime={day.key}>{day.relative === "today" ? t("chat.today") : day.relative === "yesterday" ? t("activity.yesterday") : day.label}</time>
              </div>}
              <motion.div
                layout="position"
                initial={
                  !reducedMotion && (m.id.startsWith("local-") || !mine&&!initialMessageIds.has(m.id))
                    ? { opacity: 0, y: 8, scale: 0.97 }
                    : false
                }
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: reducedMotion?0:0.24, ease: [0.22,1,0.36,1] }}
                className={cn(
                  "flex gap-2",
                  mine ? "justify-end" : "justify-start",
                  !grouped && i > 0 && "mt-2.5",
                )}
              >
                {!mine && (
                  <span className="w-7 shrink-0 self-end">
                    {!grouped && sender && <UserAvatar user={sender} size="sm" showOnline />}
                  </span>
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
                  <MessageGesture
                    disabled={editingId===m.id}
                    onHold={()=>setActionMessage(m)} onReply={()=>replyToMessage(m)}
                    className={cn(
                      "chat-bubble group/msg relative min-w-0 max-w-full text-[15px] leading-normal [overflow-wrap:anywhere]",
                      hasMedia ? "chat-bubble-media p-1" : "px-3 py-2",
                      mine ? "bubble-me bubble-out" : "bubble-in",
                      mine && grouped && "rounded-tr-md",
                      !mine && grouped && "rounded-tl-md",
                    )}
                  >
                  {m.replyTo &&
                    (() => {
                      const parent = messages.find((x) => x.id === m.replyTo);
                      const parentName =
                        parent?.senderId === meId
                          ? t("chat.me")
                          : conversation.group?.members.find((u) => u.id === parent?.senderId)?.name ?? conversation.user.name;
                      return (
                        <p
                          className={cn(
                            "mb-1.5 truncate border-l-2 pl-2 text-xs",
                            mine ? "border-brand/40 text-muted-foreground" : "border-border text-muted-foreground",
                          )}
                        >
                          <CornerUpLeft className="mr-1 inline size-3" />
                          {parentName}
                          {parent ? `: ${messageSummary(parent.content, parent.attachments, t("chat.story")).slice(0, 90) || t("chat.attachment")}` : ""}
                        </p>
                      );
                    })()}
                  {editingId === m.id ? (
                    <div className="flex min-w-[13rem] flex-col gap-1.5">
                      <PostTextEditor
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
                  ) : (
                    <MessageBody
                      content={m.content}
                      attachments={m.attachments}
                      urls={urls}
                      mine={mine}
                      onOpenStory={(story) => void openStory(story)}
                    />
                  )}
                  <time dateTime={m.createdAt} className="chat-message-time mt-1 block text-right text-[10px] text-muted-foreground tabular-nums">
                    {formatTime(m.createdAt, locale)}
                    {m.editedAt ? ` · ${t("chat.edited")}` : ""}
                  </time>

                  <span
                    className={cn(
                      "message-hover-actions absolute -top-3 hidden gap-0.5 rounded-full border bg-background p-0.5 shadow-sm opacity-0 transition-opacity md:flex md:group-hover/msg:opacity-100 md:group-focus-within/msg:opacity-100",
                      mine ? "right-1" : "left-1",
                    )}
                  >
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
                    {m.senderId === meId && m.content.trim() && !m.id.startsWith("local-") && (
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
                {(reactions[m.id]?.length ?? 0) > 0 && (
                  <div className={cn("mt-1 flex flex-wrap gap-1", mine && "justify-end")}>
                    {reactions[m.id].map((r) => (
                      <button
                        key={r.emoji}
                        type="button"
                        onClick={() => toggleReaction(m, r.emoji)}
                        aria-pressed={r.mine}
                        className={cn(
                          "inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[11px] tabular transition-colors",
                          r.mine ? "border-brand/60 bg-brand/10" : "bg-background hover:bg-subtle",
                        )}
                      >
                        {r.emoji} {r.count}
                      </button>
                    ))}
                  </div>
                )}
                </div>
              </motion.div>
              </Fragment>
            );
          })}
          <AnimatePresence>
            {typing && (
              <motion.div
                initial={reducedMotion?false:{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{duration:reducedMotion?0:.2}}
                className="mt-2.5 flex"
              >
                <TypingIndicator className="ml-9" label={t("chat.typing")}/>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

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
          {(pending.length > 0 || uploading) && (
            <div className="mb-2 flex w-full min-w-0 flex-wrap gap-2">
              {pending.map((a) => (
                <span key={a.path} className="relative inline-flex max-w-56 items-center gap-2 rounded-lg border bg-subtle py-1 pr-7 pl-1 text-xs">
                  {a.kind === "image" && urls[a.path] ? (
                    // eslint-disable-next-line @next/next/no-img-element -- підписаний URL
                    <img src={urls[a.path]} alt="" className="size-8 rounded object-cover" />
                  ) : (
                    <FileText className="ml-1 size-4" />
                  )}
                  <span className="min-w-0">
                    <span className="block truncate">{a.name}</span>
                    <span className="text-muted-foreground">{formatBytes(a.size)}</span>
                  </span>
                  <button type="button" aria-label={t("chat.removeAttachment")} onClick={() => setPending((p) => p.filter((x) => x.path !== a.path))} className="absolute top-1 right-1 rounded p-0.5 hover:bg-muted">
                    <X className="size-3" />
                  </button>
                </span>
              ))}
              {uploading && <span className="self-center text-xs text-muted-foreground">{t("chat.uploading")}</span>}
            </div>
          )}
          <div ref={composerRef} data-chat-composer className="flex w-full min-w-0 items-end gap-2 rounded-xl border bg-subtle p-1.5 pl-2 transition-colors focus-within:border-ring">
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
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={t("chat.attach")}
                  className="rounded-lg"
                  disabled={uploading || sending}
                  onClick={() => fileRef.current?.click()}
                >
                  <Paperclip />
                </Button>
                <input ref={fileRef} type="file" multiple hidden onChange={onPickFile} />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={t("chat.recordVoice")}
                  className="rounded-lg"
                  disabled={uploading || sending}
                  onClick={startRecording}
                >
                  <Mic />
                </Button>
                <PostTextEditor
                  value={text}
                  onValueChange={onType}
                  maxLength={4000}
                  onKeyDown={(e) => {
                    if (!e.nativeEvent.isComposing && e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      void send();
                    }
                  }}
                  rows={1}
                  placeholder={t("chat.messagePlaceholder")}
                  aria-label={t("chat.messageAria")}
                  className="field-sizing-content max-h-40 min-h-8 min-w-0 flex-1 resize-none bg-transparent py-1.5 text-sm outline-none placeholder:text-muted-foreground"
                />
                <EmojiPicker onPick={(e) => setText((t) => t + e)} />
                <Button
                  type="submit"
                  size="icon-sm"
                  disabled={(!text.trim() && !pending.length) || uploading || sending}
                  onPointerDown={event => { if (event.button === 0) event.preventDefault() }}
                  aria-label={t("chat.send")}
                  className="rounded-lg"
                >
                  <ArrowUp />
                </Button>
              </>
            )}
          </div>
          </fieldset>
        </form>
      )}
    </div>
      <MessageActions message={actionMessage} canEdit={Boolean(actionMessage&&actionMessage.senderId===meId&&actionMessage.content.trim()&&!actionMessage.id.startsWith("local-"))} canDelete={Boolean(actionMessage&&canDelete(actionMessage))}
        onClose={()=>setActionMessage(null)} onReply={()=>{if(actionMessage)replyToMessage(actionMessage)}} onEdit={()=>{if(actionMessage)beginEdit(actionMessage)}} onDelete={()=>{if(actionMessage)void removeMessage(actionMessage)}} onReact={emoji=>{if(actionMessage)toggleReaction(actionMessage,emoji)}} />
      {wideChat && sideMode !== "hidden" && <ChatSidePanel mode={sideMode} onModeChange={mode => { setSideMode(mode); if (mode === "hidden") infoButtonRef.current?.focus() }} conversation={conversation} convId={convId} messages={messages} meId={meId} blocked={blocked}/>}
      {!wideChat && infoOpen && (
        <ChatInfoPanel
          conversation={conversation}
          convId={convId}
          messages={messages}
          meId={meId}
          blocked={blocked}
          onClose={() => { setInfoOpen(false); infoButtonRef.current?.focus() }}
        />
      )}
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

"use client"

import { useCallback, useEffect, useLayoutEffect, useRef, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { AnimatePresence, motion, useReducedMotion } from "framer-motion"
import { BarChart3, CalendarClock, Check, ChevronDown, Code2, Globe2, ImageIcon, Loader2, Music2, Plus, Save, Users2, X } from "lucide-react"
import { toast } from "sonner"
import type { Post, PostAudience, PostMedia, PostMode } from "@/types"
import { Button } from "@/components/ui/button"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { UserAvatar } from "@/components/user-avatar"
import { CloseFriendsIcon, SparkIcon } from "@/components/icons"
import { createPost } from "@/lib/actions/posts"  
import { useMe, useViewer } from "@/lib/viewer-store"
import { computeExpiry, GLOW } from "@/lib/glow"
import { EmojiPicker } from "@/components/ui/emoji-picker"
import { StoryEntry } from "@/components/stories/story-entry"
import { BuilderFormats } from "@/components/projects/builder-formats"
import { PostTextEditor } from "@/components/post-text-editor"
import { ComposerLauncher } from "./composer-launcher"
import { nowISO } from "@/lib/format"
import { cn } from "@/lib/utils"
import { isMockMode } from "@/lib/env"
import { AudioCard } from "@/components/audio-card"
import { gifMime } from "@/lib/gif-media"
import { audioMime, audioTitle } from "@/lib/audio-media"
import { POST_MEDIA_ACCEPT, imageSize, isVideoFile, uploadImage, videoSize } from "@/lib/storage"
import { getSupabaseBrowserClient } from "@/lib/supabase/client"
import { useI18n } from "@/lib/i18n/context"
import { useDeviceDraft } from "@/hooks/useDeviceDraft"
import { requestFingerprint, validPostDraft } from "@/lib/post-request"
import { savePublicationDraft, publishPublicationDraft } from "@/lib/actions/publication-drafts"
import type { PublicationDraft } from "@/lib/publication-drafts"
import { DRAFTS_PATH } from "@/lib/publication-device-drafts"
import { ScheduleDialog } from "@/components/publications/schedule-dialog"

const MAX = 500
const TEXT_MAX = 2000
const MOCK_IMAGES = ["/mock/post-1.jpg", "/mock/post-2.jpg", "/mock/post-3.jpg", "/mock/post-4.jpg"]

function CharRing({ count, limit = MAX }: { count: number; limit?: number }) {
  const { t } = useI18n()
  const r = 9
  const c = 2 * Math.PI * r
  const pct = Math.min(count / limit, 1)
  const left = limit - count
  const color = left <= 10 ? "var(--destructive)" : left <= 40 ? "var(--glow)" : "var(--brand)"
  return (
    <span className="relative inline-flex size-6 items-center justify-center" aria-label={t("composer.charsLeft", { left })}>
      <motion.svg viewBox="0 0 24 24" className="size-6 -rotate-90" animate={{ scale: left <= 40 ? 1.12 : 1 }}>
        <circle cx="12" cy="12" r={r} fill="none" stroke="var(--border)" strokeWidth="2" />
        <motion.circle
          cx="12"
          cy="12"
          r={r}
          fill="none"
          strokeWidth="2"
          strokeLinecap="round"
          strokeDasharray={c}
          animate={{ strokeDashoffset: c * (1 - pct), stroke: color }}
          transition={{ duration: 0.15 }}
        />
      </motion.svg>
      {left <= 40 && (
        <span className={cn("absolute font-mono text-[9px] tabular", left <= 10 ? "text-destructive" : "text-muted-foreground")}>
          {left}
        </span>
      )}
    </span>
  )
}

function GlowToggle({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  const reduce = useReducedMotion()
  const { t } = useI18n()
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-label={t("composer.glowAria")}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onChange(!on)}
          className={cn(
            "relative inline-flex h-8 items-center gap-1.5 overflow-hidden rounded-full border px-2.5 text-xs font-medium transition-colors",
            on ? "border-glow/40 bg-glow/10 text-glow" : "border-transparent text-muted-foreground hover:bg-muted hover:text-foreground"
          )}
        >
          <span className="relative inline-flex">
            <AnimatePresence>
              {on && !reduce && (
                <motion.span
                  key="halo"
                  className="absolute -inset-2 rounded-full"
                  style={{ background: "radial-gradient(circle, color-mix(in oklab, var(--glow) 60%, transparent), transparent 70%)" }}
                  initial={{ scale: 0.2, opacity: 0.9 }}
                  animate={{ scale: 1.6, opacity: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.5, ease: "easeOut" }}
                />
              )}
            </AnimatePresence>
            <motion.span
              animate={on ? { rotate: [0, 90], scale: [0.8, 1.15, 1] } : { rotate: 0, scale: 1 }}
              transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
              className="relative inline-flex"
            >
              <SparkIcon filled={on} className={cn("size-4", on && "drop-shadow-[0_0_6px_var(--glow)]")} />
            </motion.span>
          </span>
          <span>{on ? t("composer.glowHoursLabel", { hours: GLOW.baseHours }) : t("composer.glowLabel")}</span>
        </button>
      </TooltipTrigger>
      <TooltipContent className="max-w-64 text-balance">
        {t("composer.glowTooltip", {
          hours: GLOW.baseHours,
          perLight: GLOW.hoursPerLight,
          permanentAt: GLOW.permanentAt,
        })}
      </TooltipContent>
    </Tooltip>
  )
}

type Circle = { id: string; name: string; emoji: string }

function useMyCircles(enabled: boolean) {
  const [circles, setCircles] = useState<Circle[]>([])
  useEffect(() => {
    const supabase = getSupabaseBrowserClient()
    if (!supabase || !enabled) return
    let alive = true
    void supabase
      .from("circles")
      .select("id, name, emoji")
      .order("created_at", { ascending: true })
      .then(({ data }) => alive && setCircles((data ?? []) as Circle[]))
    return () => {
      alive = false
    }
  }, [enabled])
  return circles
}

function AudiencePicker({
  value,
  circleId,
  onChange,
}: {
  value: PostAudience
  circleId: string | null
  onChange: (v: PostAudience, circleId?: string | null) => void
}) {
  const closeCount = useViewer((s) => s.closeFriends.length)
  const circles = useMyCircles(!isMockMode)
  const { t, tp } = useI18n()
  const options = [
    { value: "public" as const, label: t("composer.audience.everyone"), hint: t("composer.audience.everyoneHint"), icon: <Globe2 className="size-4" /> },
    {
      value: "close_friends" as const,
      label: t("composer.audience.close"),
      hint: tp("composer.audience.closeHint", closeCount),
      icon: <CloseFriendsIcon className="size-4 text-close" />,
    },
  ]
  const circle = value === "circle" ? circles.find((c) => c.id === circleId) : undefined
  const current = circle
    ? { value: "circle" as const, label: circle.name, hint: "", icon: <Users2 className="size-4" /> }
    : (options.find((o) => o.value === value) ?? options[0])
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        onMouseDown={(e) => e.preventDefault()}
        className={cn(
          "inline-flex h-8 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
          value === "close_friends" ? "border-close/40 bg-close/10 text-close" : "text-muted-foreground hover:bg-muted hover:text-foreground"
        )}
      >
        {current.icon}
        <span className="max-sm:hidden">{current.label}</span>
        <ChevronDown className="size-3.5 opacity-60" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-60">
        <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">{t("composer.audience.title")}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {options.map((o) => (
          <DropdownMenuItem key={o.value} onSelect={() => onChange(o.value, null)} className="py-2">
            {o.icon}
            <span className="flex-1">
              <span className="block text-sm">{o.label}</span>
              <span className="block text-xs text-muted-foreground">{o.hint}</span>
            </span>
            {value === o.value && <Check className="size-4" />}
          </DropdownMenuItem>
        ))}
        {circles.length > 0 && <DropdownMenuSeparator />}
        {circles.map((c) => (
          <DropdownMenuItem key={c.id} onSelect={() => onChange("circle", c.id)} className="py-2">
            <Users2 className="size-4" />
            <span className="flex-1">
              <span className="block text-sm">{c.name}</span>
              <span className="block text-xs text-muted-foreground">{t("composer.audience.circleHint")}</span>
            </span>
            {value === "circle" && circleId === c.id && <Check className="size-4" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function Composer({
  onPublish,
  onSettled,
  placeholder,
  compact = false,
  communityId = null,
  replyTo = null,
  quote = null,
  onCancelQuote,
  submitLabel,
  focusSignal = 0,
  surface = "flat",
  storedDraft,
  deviceScope,
}: {
  onPublish?: (post: Post) => void
  onSettled?: (localId: string, post: Post | null) => void
  placeholder?: string
  compact?: boolean
  communityId?: string | null
  replyTo?: string | null
  quote?: Post | null
  onCancelQuote?: () => void
  submitLabel?: string
  focusSignal?: number
  surface?: "flat" | "card"
  storedDraft?: PublicationDraft
  deviceScope?: string
}) {
  const me = useMe()
  const focus = useViewer(s => s.calm.focus)
  const router = useRouter()
  const { t } = useI18n()
  const placeholderText = placeholder ?? t("composer.placeholder")
  const submitText = submitLabel ?? t("composer.publish")
  const [text, setText] = useState(storedDraft?.value.text ?? "")
  const [image, setImage] = useState<string | null>(storedDraft?.value.image ?? null)
  const [code, setCode] = useState<{ lang: string; code: string } | null>(storedDraft?.value.code ?? null)
  const [poll, setPoll] = useState<string[] | null>(storedDraft?.value.poll ?? null)
  const [mode, setMode] = useState<PostMode>(storedDraft?.value.mode ?? "permanent")
  const [audience, setAudience] = useState<PostAudience>(storedDraft?.value.audience ?? "public")
  const [circleId, setCircleId] = useState<string | null>(storedDraft?.value.circleId ?? null)
  const [imageMeta, setImageMeta] = useState<{ width: number; height: number; video?: boolean; mime?: string; name?: string } | null>(storedDraft?.value.imageMeta ?? null)
  const cloudDraft = useRef<PublicationDraft | undefined>(storedDraft)
  const cloudId = useRef<string | null>(storedDraft?.id ?? null)
  const [cloudBusy, setCloudBusy] = useState(false)
  const [scheduleOpen, setScheduleOpen] = useState(false)
  const [uploading, setUploading] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const [open, setOpen] = useState(compact || !!storedDraft || !!deviceScope)
  const [pending, startTransition] = useTransition()
  const ref = useRef<HTMLTextAreaElement>(null)
  const shellRef = useRef<HTMLDivElement>(null)
  const topLevel = !replyTo && !quote
  const [draftOwner, setDraftOwner] = useState(storedDraft?.author_id ?? (isMockMode ? me.id : ""))
  useEffect(() => {
    const client = getSupabaseBrowserClient()
    if (!client) return
    let alive = true
    const subscription = client.auth.onAuthStateChange((_event, session) => { if (alive) setDraftOwner(session?.user.id ?? "") })
    return () => { alive = false; subscription.data.subscription.unsubscribe() }
  }, [])
  const draft = useDeviceDraft(draftOwner, deviceScope ?? (storedDraft ? `post:stored:${storedDraft.id}` : `post:${communityId ?? "home"}:${replyTo ?? ""}:${quote?.id ?? ""}`), validPostDraft)
  const submitting = useRef(false)
  const request = useRef<{ id: string; signature: string } | null>(null)
  const latestText = useRef("")
  useLayoutEffect(() => { latestText.current = requestFingerprint({ text, image, code, poll, mode, audience, circleId, imageMeta }) })

  const dirty = text.length > 0 || !!image || !!code || !!poll
  const previousOwner = useRef(draftOwner)
  const initialValue = storedDraft?.value
  const locallyChanged = !initialValue || requestFingerprint({ text, image, code, poll, mode, audience, circleId, imageMeta }) !== requestFingerprint({ text: initialValue.text, image: initialValue.image, code: initialValue.code, poll: initialValue.poll, mode: initialValue.mode, audience: initialValue.audience, circleId: initialValue.circleId, imageMeta: initialValue.imageMeta })
  useLayoutEffect(() => {
    if (previousOwner.current === draftOwner) return
    previousOwner.current = draftOwner
    setText(""); setImage(null); setCode(null); setPoll(null); setMode("permanent"); setAudience("public"); setCircleId(null); setImageMeta(null)
    request.current = null
    cloudDraft.current = undefined; cloudId.current = null; setScheduleOpen(false)
  }, [draftOwner])
  useLayoutEffect(() => {
    if (!draft.ready || draft.recovery || !locallyChanged) return
    if (dirty) draft.persist({ text, image, code, poll, mode, audience, circleId, imageMeta, request: request.current }, null)
    else draft.clear()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, image, code, poll, mode, audience, circleId, imageMeta, dirty, locallyChanged, draft.ready, draft.recovery])

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("compose") !== "1") return
    const t = setTimeout(() => {
      setOpen(true)
      ref.current?.focus()
    }, 0)
    return () => clearTimeout(t)
  }, [])

  useEffect(() => {
    if (focusSignal <= 0) return
    ref.current?.focus()
    ref.current?.scrollIntoView({ block: "center", behavior: "smooth" })
  }, [focusSignal])

  useEffect(() => {
    if (compact || !open) return
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node
      if (shellRef.current?.contains(t) || (t as HTMLElement).closest?.("[data-radix-popper-content-wrapper], [role=dialog]")) return
      if (!dirty) setOpen(false)
    }
    document.addEventListener("pointerdown", onDown)
    return () => document.removeEventListener("pointerdown", onDown)
  }, [open, dirty, compact])

  const pollValid = !poll || poll.filter((o) => o.trim()).length >= 2
  const limit = !image && !poll && !code ? TEXT_MAX : MAX

  const canSave = dirty && !pending && !cloudBusy && !uploading && draft.ready && !draft.recovery
  const canPost = canSave && (text.trim().length > 0 || image || code?.code.trim() || poll) && text.length <= limit && pollValid
  const showTools = !compact || text.length > 0 || image || code || poll || open

  const reset = () => {
    setText("")
    setImage(null)
    setImageMeta(null)
    setCircleId(null)
    setCode(null)
    setPoll(null)
    setMode("permanent")
    setAudience("public")
    onCancelQuote?.()
  }

  const saveToCloud = async (publishAt: string | null, timezone: string) => {
    if (!canSave || submitting.current) return false
    const owner = draftOwner, value = { text, image, code, poll, mode, audience, circleId, imageMeta, request: request.current }
    const fingerprint = requestFingerprint({ text, image, code, poll, mode, audience, circleId, imageMeta })
    cloudId.current ??= crypto.randomUUID()
    submitting.current = true; setCloudBusy(true)
    try {
      const result = await savePublicationDraft(cloudId.current, cloudDraft.current?.revision ?? 0, value, publishAt, timezone, owner)
      if (previousOwner.current !== owner) return false
      if (!result.ok || !result.data) { toast.error(result.ok ? "Не вдалося підтвердити збереження" : result.error); return false }
      cloudDraft.current = result.data
      draft.clearIfUnchanged(value)
      if (!storedDraft && latestText.current === fingerprint) { reset(); cloudDraft.current = undefined; cloudId.current = null }
      toast.success(publishAt ? "Допис заплановано" : "Чернетку збережено", { action: { label: "Відкрити", onClick: () => router.push(DRAFTS_PATH) } })
      router.refresh()
      return true
    } catch { toast.error("Не вдалося зберегти. Текст залишився у формі"); return false }
    finally { submitting.current = false; setCloudBusy(false) }
  }

  const handleFile = useCallback(async (file: File) => {
    if (!file || pending || !draft.ready || draft.recovery) return
    if (file.size > 25 * 1024 * 1024) {
      toast.error(t("composer.toast.tooBig"))
      return
    }
    setUploading(true)
    const video = isVideoFile(file)
    const audio = audioMime(file.type, file.name)
    let res: Awaited<ReturnType<typeof uploadImage>>
    let size: { width: number; height: number }
    try {
      ;[res, size] = await Promise.all([uploadImage("post-media", file), audio ? Promise.resolve({ width: 0, height: 0 }) : video ? videoSize(file) : imageSize(file)])
    } catch {
      toast.error("Не вдалося завантажити файл. Ваш текст збережено.")
      return
    } finally { setUploading(false) }
    if (!res.ok) {
      toast.error(res.error)
      return
    }
    setImage(res.url)
    setImageMeta({ ...size, video, mime: gifMime(file.type, file.name) ?? audio ?? file.type, ...(audio ? { name: audioTitle(file.name) } : {}) })
    if (ref.current) ref.current.style.height = "auto"
  }, [pending, draft.ready, draft.recovery, t])

  const onPickImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ""
    if (!file) return
    await handleFile(file)
  }

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if (compact && !open && !dirty) return
      const items = e.clipboardData?.items
      if (!items) return
      for (let i = 0; i < items.length; i++) {
        const item = items[i]
        if (item.kind === "file") {
          const file = item.getAsFile()
          if (file) {
            e.preventDefault()
            void handleFile(file)
            break
          }
        }
      }
    }
    window.addEventListener("paste", onPaste)
    return () => window.removeEventListener("paste", onPaste)
  }, [compact, open, dirty, handleFile])

  const submit = () => {
    if (!canPost || submitting.current) return
    if (cloudDraft.current) {
      const saved = cloudDraft.current, owner = draftOwner
      const value = { text, image, code, poll, mode, audience, circleId, imageMeta, request: request.current }
      submitting.current = true
      startTransition(async () => {
        try {
          const result = await publishPublicationDraft(saved.id, saved.revision, value, owner)
          if (previousOwner.current !== owner) return
          if (!result.ok) { toast.error(result.error); return }
          draft.clearIfUnchanged(value)
          toast.success("Допис опубліковано")
          router.push(DRAFTS_PATH); router.refresh()
        } catch { toast.error("Не вдалося підтвердити публікацію. Спробуйте ще раз") }
        finally { submitting.current = false }
      })
      return
    }
    const media: PostMedia[] = []
    if (image && imageMeta?.mime?.startsWith("audio/")) media.push({ type: "audio", url: image, name: imageMeta.name, mime: imageMeta.mime })
    else if (image && imageMeta?.video) media.push({ type: "video", url: image, mime: imageMeta.mime, width: imageMeta.width, height: imageMeta.height })
    else if (image) media.push({ type: "image", url: image, mime: imageMeta?.mime, width: imageMeta?.width ?? 1200, height: imageMeta?.height ?? 800 })
    if (code?.code.trim()) media.push({ type: "code", lang: code.lang, code: code.code })
    const options = poll?.map((o) => o.trim()).filter(Boolean) ?? []
    if (poll) media.push({ type: "poll", options })

    const createdAt = nowISO()
    const postMode: PostMode = topLevel ? mode : "permanent"
    const optimisticPost: Post = {
      id: `local-${crypto.randomUUID()}`,
      author: me,
      content: text.trim(),
      media: media.filter((m) => m.type !== "poll"),
      poll: poll ? { options, votes: options.map(() => 0), votedIndex: null, endsAt: "soon" } : null,
      createdAt,
      lights: 0,
      lit: false,
      replies: 0,
      reposts: 0,
      reposted: false,
      quote,
      replyTo,
      mode: postMode,
      expiresAt: postMode === "glow" ? computeExpiry(createdAt, 0) : null,
      audience: topLevel ? audience : "public",
    }
    const postCircleId = circleId
    const input = {
      content: optimisticPost.content, media, communityId, replyTo, repostOf: quote?.id ?? null,
      mode: optimisticPost.mode, audience: optimisticPost.audience,
      circleId: optimisticPost.audience === "circle" ? postCircleId : null,
    }
    const signature = requestFingerprint(input)
    if (request.current?.signature !== signature) request.current = { id: crypto.randomUUID(), signature }
    const requestId = request.current.id
    const submittedDraft = { text, image, code, poll, mode, audience, circleId, imageMeta, request: request.current }
    const submittedText = requestFingerprint({ text, image, code, poll, mode, audience, circleId, imageMeta })
    draft.persist(submittedDraft, null)
    submitting.current = true
    onPublish?.(optimisticPost)

    startTransition(async () => {
      try {
      const res = await createPost({ ...input, requestId })
      if (res.ok && !res.mock && res.data?.id)
        onSettled?.(optimisticPost.id, { ...optimisticPost, id: res.data.id, clientKey: optimisticPost.id })
      if (!res.ok) onSettled?.(optimisticPost.id, null)
      if (res.ok) {
        if (latestText.current === submittedText) {
          reset()
          if (!compact) setOpen(false)
        }
        draft.clearIfUnchanged(submittedDraft)
        request.current = null
        toast.success(
          replyTo ? t("composer.toast.replySent") : optimisticPost.mode === "glow" ? t("composer.toast.glowPosted") : t("composer.toast.posted"),
          {
            description: res.mock
              ? t("composer.toast.mockDesc")
              : optimisticPost.mode === "glow"
                ? t("composer.toast.glowDesc", { hours: GLOW.baseHours })
                : undefined,
          }
        )
      }
      else {
        toast.error(res.error)
        if (res.needsOnboarding) router.push("/onboarding")
      }
      } catch {
        onSettled?.(optimisticPost.id, null)
        toast.error("Не вдалося підтвердити публікацію. Текст залишився — спробуйте ще раз.")
      } finally { submitting.current = false }
    })
  }

  return (
    <div
      className={cn(
        compact ? "py-3" : "py-3.5",
        surface === "card" ? "mx-3 mt-1 mb-2.5 rounded-2xl bg-card px-4" : "border-b px-4",
      )}
    >
      {draft.recovery && <div className="mb-3 space-y-2 rounded-lg border bg-muted/30 p-3 text-sm"><p>Є чернетка з цього пристрою.</p><div className="flex gap-2"><Button size="sm" onClick={() => {
        const value = draft.recovery!.value
        setText(value.text); setImage(value.image); setCode(value.code); setPoll(value.poll); setMode(value.mode); setAudience(value.audience); setCircleId(value.circleId); setImageMeta(value.imageMeta)
        request.current = value.request ?? null
        setOpen(true); draft.dismiss()
      }}>Відновити</Button><Button size="sm" variant="ghost" onClick={draft.clear}>Відкинути</Button></div></div>}
      <fieldset disabled={pending || cloudBusy || !draft.ready || !!draft.recovery} className="min-w-0">
      <input ref={fileRef} type="file" accept={POST_MEDIA_ACCEPT} hidden onChange={onPickImage} />
      <motion.div
        ref={shellRef}
        layout
        transition={{ type: "spring", stiffness: 420, damping: 36 }}
        style={{ borderRadius: compact ? 0 : open ? 14 : 999 }}
        className={cn(
          "relative",
          !compact && "border bg-subtle/60",
          !compact && open && "bg-background shadow-[0_0_0_4px_color-mix(in_oklab,var(--foreground)_3%,transparent)]",
          !compact && mode === "glow" && open && "border-glow/35 shadow-[0_0_0_4px_color-mix(in_oklab,var(--glow)_8%,transparent),0_0_40px_-16px_var(--glow)]"
        )}
      >
        {!compact && !open ? (
          <motion.div layout="position">
            <ComposerLauncher avatar={isMockMode || focus ? <UserAvatar user={me} size="md" className="size-8"/> : <StoryEntry/>}
              placeholder={placeholderText} photoLabel={t("composer.tools.image")} glowLabel={t("composer.glowAria")}
              glow={mode==="glow"} allowGlow={topLevel} disabled={pending || !draft.ready || !!draft.recovery} uploading={uploading} inputRef={fileRef}
              onOpen={action=>{setOpen(true);if(action==="glow")setMode("glow");requestAnimationFrame(()=>ref.current?.focus())}}/>
          </motion.div>
        ) : (
          <motion.div layout="position" className={cn("flex gap-3", !compact && "p-3")}>
            <UserAvatar user={me} size={compact ? "lg" : "md"} className={cn(!compact && "mt-0.5")} />
            <div className="min-w-0 flex-1">
              <PostTextEditor
                ref={ref}
                value={text}
                onValueChange={setText}
                onFocus={() => setOpen(true)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) submit()
                  if (e.key === "Escape" && !dirty && !compact) setOpen(false)
                }}
                placeholder={mode === "glow" ? t("composer.glowPlaceholder") : placeholderText}
                rows={1}
                aria-label={t("composer.textAria")}
                className={cn(
                  "field-sizing-content block max-h-[50vh] min-h-[44px] w-full resize-none bg-transparent pt-1.5 text-[17px] leading-[1.5] outline-none placeholder:text-muted-foreground/80",
                  compact && "min-h-9 pt-1.5 text-[15px]"
                )}
              />

              {topLevel && <div className="mt-2 space-y-2"><BuilderFormats key={me.id} text={text} onChange={setText} disabled={pending}/><p className="px-1 text-xs text-muted-foreground">{mode==="permanent" ? "Допис зберігається постійно, незалежно від реакцій." : "Ви обрали тимчасовий формат Glow."}</p></div>}
              <AnimatePresence initial={false}>
                {image && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="relative mt-2 overflow-hidden rounded-xl border"
                  >
                    {imageMeta?.mime?.startsWith("audio/") ? (
                      <AudioCard key={image} src={image} title={imageMeta.name || "Аудіо"} className="border-0 pr-10" />
                    ) : imageMeta?.video ? (
                      <video src={image} muted playsInline controls preload="metadata" className="max-h-72 w-full bg-black object-contain" />
                    ) : (
                      // eslint-disable-next-line @next/next/no-img-element -- прев'ю локального файлу
                      <img src={image} alt="" className="max-h-72 w-full object-cover" />
                    )}
                    <button
                      onClick={() => setImage(null)}
                      aria-label={t("composer.removeImage")}
                      className="absolute top-2 right-2 inline-flex size-7 items-center justify-center rounded-full bg-black/70 text-white backdrop-blur transition-colors hover:bg-black"
                    >
                      <X className="size-4" />
                    </button>
                  </motion.div>
                )}

                {code && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="mt-2 overflow-hidden rounded-lg border bg-subtle"
                  >
                    <div className="flex h-9 items-center justify-between border-b px-3">
                      <select
                        value={code.lang}
                        onChange={(e) => setCode({ ...code, lang: e.target.value })}
                        aria-label={t("composer.codeLangAria")}
                        className="bg-transparent font-mono text-xs text-muted-foreground outline-none"
                      >
                        {["tsx", "ts", "js", "sql", "rust", "py", "css", "bash"].map((l) => (
                          <option key={l} value={l}>{l}</option>
                        ))}
                      </select>
                      <button onClick={() => setCode(null)} aria-label={t("composer.removeCode")} className="text-muted-foreground hover:text-foreground">
                        <X className="size-4" />
                      </button>
                    </div>
                    <textarea
                      value={code.code}
                      onChange={(e) => setCode({ ...code, code: e.target.value })}
                      placeholder={t("composer.codePlaceholder")}
                      spellCheck={false}
                      className="field-sizing-content block min-h-24 w-full resize-none bg-transparent p-3 font-mono text-[12.5px] leading-[1.7] outline-none"
                    />
                  </motion.div>
                )}

                {poll && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="mt-2 space-y-2 overflow-hidden rounded-lg border p-3"
                  >
                    {poll.map((opt, i) => (
                      <input
                        key={i}
                        value={opt}
                        maxLength={40}
                        onChange={(e) => setPoll(poll.map((o, j) => (j === i ? e.target.value : o)))}
                        placeholder={t("composer.poll.option", { n: i + 1 })}
                        className="h-9 w-full rounded-md border bg-background px-3 text-sm outline-none focus:border-ring"
                      />
                    ))}
                    <div className="flex items-center justify-between">
                      {poll.length < 4 ? (
                        <Button variant="ghost" size="xs" onClick={() => setPoll([...poll, ""])}>
                          <Plus /> {t("composer.poll.add")}
                        </Button>
                      ) : <span />}
                      <Button variant="ghost" size="xs" onClick={() => setPoll(null)} className="text-destructive hover:text-destructive">
                        {t("composer.poll.remove")}
                      </Button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {quote && (
                <div className="mt-2 rounded-xl border bg-subtle/50 p-3">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <UserAvatar user={quote.author} size="md" className="size-5" />
                    <span className="font-medium text-foreground">{quote.author.name}</span>
                    <span className="truncate">@{quote.author.username}</span>
                    {onCancelQuote && (
                      <button
                        type="button"
                        aria-label={t("composer.removeQuote")}
                        onClick={onCancelQuote}
                        className="ml-auto shrink-0 text-muted-foreground hover:text-foreground"
                      >
                        <X className="size-4" />
                      </button>
                    )}
                  </div>
                  {quote.content?.trim() && (
                    <p className="mt-1.5 line-clamp-3 text-sm leading-snug text-foreground/80">{quote.content}</p>
                  )}
                </div>
              )}

              <AnimatePresence initial={false}>
                {showTools && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.18 }}
                    className="overflow-hidden"
                  >
                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t pt-2.5">
                      <div className="-ml-2 flex items-center">
                        {isMockMode ? (
                          <>
                            <ToolButton label={t("composer.tools.image")} onClick={() => {
                              setImage(MOCK_IMAGES[Math.floor(Date.now() / 1000) % MOCK_IMAGES.length])
                              setImageMeta(null)
                            }}>
                              <ImageIcon />
                            </ToolButton>
                            <ToolButton label="Додати демоаудіо" onClick={() => {
                              setImage("/mock/demo-track.wav")
                              setImageMeta({ width: 0, height: 0, mime: "audio/wav", name: "Вечірній ескіз" })
                            }}>
                              <Music2 />
                            </ToolButton>
                          </>
                        ) : (
                          <>
                            <ToolButton label={uploading ? t("composer.tools.uploading") : t("composer.tools.media")} active={!!image} onClick={() => fileRef.current?.click()}>
                              {uploading ? <Loader2 className="animate-spin" /> : <ImageIcon />}
                            </ToolButton>
                          </>
                        )}
                        <ToolButton label={t("composer.tools.code")} active={!!code} onClick={() => setCode(code ? null : { lang: "tsx", code: "" })}>
                          <Code2 />
                        </ToolButton>
                        <ToolButton label={t("composer.tools.poll")} active={!!poll} onClick={() => setPoll(poll ? null : ["", ""])}>
                          <BarChart3 />
                        </ToolButton>
                          <EmojiPicker onPick={(e) => setText((t) => t + e)} />
                        {topLevel && (
                          <span className="ml-1.5 flex items-center gap-1.5">
                            <GlowToggle on={mode === "glow"} onChange={(v) => setMode(v ? "glow" : "permanent")} />
                            <AudiencePicker
                              value={audience}
                              circleId={circleId}
                              onChange={(v, c) => {
                                setAudience(v)
                                setCircleId(c ?? null)
                              }}
                            />
                          </span>
                        )}
                      </div>
                      <div className="ml-auto flex items-center gap-3">
                        {text.length > 0 && <CharRing count={text.length} limit={limit} />}
                        {text.length > 0 && <span className="h-6 w-px bg-border" />}
                        <Button
                          size="sm"
                          disabled={!canPost}
                          onClick={submit}
                          className={cn("rounded-full px-4", mode === "glow" && topLevel && "bg-glow text-black hover:bg-glow/90")}
                        >
                          {mode === "glow" && topLevel ? t("composer.glowPublish") : submitText}
                        </Button>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        )}
      </motion.div>
      </fieldset>
      {topLevel && !communityId && dirty && <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button size="sm" variant="ghost" disabled={!canSave} onClick={() => void saveToCloud(cloudDraft.current?.status === "scheduled" ? cloudDraft.current.publish_at : null, cloudDraft.current?.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone)}><Save className="size-4" />Зберегти чернетку</Button>
        <Button size="sm" variant="ghost" disabled={!canPost} onClick={() => setScheduleOpen(true)}><CalendarClock className="size-4" />{storedDraft?.status === "scheduled" ? "Змінити час" : "Запланувати"}</Button>
      </div>}
      {scheduleOpen && <ScheduleDialog open onOpenChange={setScheduleOpen} pending={cloudBusy} initial={storedDraft?.publish_at} onSchedule={saveToCloud} />}
      {dirty && draft.stored !== null && <p role="status" className="mt-2 text-xs text-muted-foreground">{draft.stored ? "Чернетку збережено на цьому пристрої" : "Не вдалося зберегти чернетку в браузері"}</p>}
    </div>
  )
}

function ToolButton({
  label,
  onClick,
  active,
  children,
}: {
  label: string
  onClick: () => void
  active?: boolean
  children: React.ReactNode
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={label}
          aria-pressed={active}
          onClick={onClick}
          onMouseDown={(e) => e.preventDefault()}
          className={cn("rounded-full text-brand hover:bg-brand/10 hover:text-brand", active && "bg-brand/10")}
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}

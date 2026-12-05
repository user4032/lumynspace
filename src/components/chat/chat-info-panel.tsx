"use client"

import { ProfileBio } from "@/components/profile/profile-bio"
import { EditGroupDialog } from "./edit-group-dialog"
import { profileThemeVars } from "@/lib/profile-theme"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useRef, useState, useTransition } from "react"
import { BellOff, Ban, Flag, LogOut, UserMinus, UserPlus, Users2, X } from "lucide-react"
import { toast } from "sonner"
import type { Conversation, Message, User } from "@/types"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { avatarGradient, UserAvatar } from "@/components/user-avatar"
import { VerifiedBadge } from "@/components/verified-badge"
import { StatusIcon, isStatusIconKey } from "@/components/status-icon"
import { ReportDialog } from "@/components/moderation/report-dialog"
import { useModeration } from "@/components/moderation/use-moderation"
import { leaveGroup, removeGroupMember } from "@/lib/actions/social"
import { getSupabaseBrowserClient } from "@/lib/supabase/client"
import { formatBytes, useSignedUrls } from "@/lib/chat-files"
import { useNow } from "@/hooks/useNow"
import { splitLegacy } from "./message-body"
import { AddGroupMembersDialog } from "@/components/chat/add-group-members-dialog"
import { useI18n } from "@/lib/i18n/context"
import { CachedDownload } from "@/components/cached-download"
import { ChatLibrary } from "./chat-library"
import { PhotoTrigger } from "@/components/feed/photo-trigger"
import { ChatWallpaperPicker, type useChatWallpaper } from "./chat-wallpaper"
import { hiResAvatarUrl } from "@/lib/avatar"

export function ChatInfoPanel({
  conversation,
  convId,
  messages,
  meId,
  blocked,
  wallpaper,
  onClose,
  embedded = false,
}: {
  conversation: Conversation
  convId: string
  messages: Message[]
  meId: string
  blocked: boolean
  wallpaper: ReturnType<typeof useChatWallpaper>
  onClose: () => void
  embedded?: boolean
}) {
  const { t } = useI18n()
  const user = conversation.user
  const now = useNow()
  const { block } = useModeration()
  const [reportOpen, setReportOpen] = useState(false)
  const [editGroupOpen, setEditGroupOpen] = useState(false)
  const [mutual, setMutual] = useState<number | null>(null)
  const [muted, setMuted] = useState<boolean | null>(null)
  const [avatarExpanded, setAvatarExpanded] = useState(false)
  const pullStart = useRef<{ x: number; y: number } | null>(null)
  const lastAvatarGesture = useRef(-Infinity)
  const saved = /^[0-9a-f-]{36}$/i.test(convId)
  const isGroup = Boolean(conversation.group)
  const panelClassName = "flex h-full min-h-0 min-w-0 flex-col overflow-y-auto overscroll-contain bg-background"
  const [isCreator, setIsCreator] = useState(false)
  const [addOpen, setAddOpen] = useState(false)
  const [kick, setKick] = useState<{ id: string; name: string } | null>(null)
  const [kicking, startKick] = useTransition()
  const router = useRouter()
  const [me, setMe] = useState<{ username: string; name: string; avatarUrl: string | null } | null>(null)

  useEffect(() => {
  if (!isGroup || !meId) return
  const supabase = getSupabaseBrowserClient()
  if (!supabase) return
  let cancelled = false
  void supabase
    .from("profiles")
    .select("username, display_name, avatar_url")
    .eq("id", meId)
    .maybeSingle()
    .then(({ data }) => {
      if (cancelled || !data) return
      setMe({ username: data.username, name: data.display_name || data.username, avatarUrl: data.avatar_url })
    })
  return () => {
    cancelled = true
  }
}, [isGroup, meId])


  useEffect(() => {
    if (!isGroup || !saved || !meId) return
    const supabase = getSupabaseBrowserClient()
    if (!supabase) return
    let cancelled = false
    void supabase
      .from("conversations")
      .select("created_by")
      .eq("id", convId)
      .maybeSingle()
      .then(({ data }) => {
        if (!cancelled) setIsCreator((data as { created_by?: string } | null)?.created_by === meId)
      })
    return () => {
      cancelled = true
    }
  }, [isGroup, saved, convId, meId])

  const confirmKick = () => {
    if (!kick) return
    startKick(async () => {
      const res = await removeGroupMember(convId, kick.id)
      if (res.ok) {
        toast.success(t("chat.memberRemovedToast", { name: kick.name }))
        setKick(null)
        router.refresh()
      } else toast.error(res.error)
    })
  }

  useEffect(() => {
    const supabase = getSupabaseBrowserClient()
    if (!supabase || !meId) return
    let cancelled = false
    void (async () => {
      const { data: mine } = await supabase.from("follows").select("following_id").eq("follower_id", meId).eq("status", "accepted").limit(1000)
      const ids = (mine ?? []).map((r) => r.following_id).filter((id) => id !== user.id)
      let n = 0
      if (ids.length) {
        const { count } = await supabase
          .from("follows")
          .select("follower_id", { count: "exact", head: true })
          .eq("following_id", user.id)
          .eq("status", "accepted")
          .in("follower_id", ids)
        n = count ?? 0
      }
      if (!cancelled) setMutual(n)
      if (saved) {
        const { data, error } = await supabase.from("conversation_members").select("muted" as "user_id").match({ conversation_id: convId, user_id: meId }).maybeSingle()
        if (!cancelled) setMuted(error ? null : Boolean((data as { muted?: boolean } | null)?.muted))
      }
    })()
    return () => {
      cancelled = true
    }
  }, [meId, user.id, convId, saved])

  const toggleMute = async (v: boolean) => {
    const supabase = getSupabaseBrowserClient()
    if (!supabase) return
    setMuted(v)
    const { error } = await supabase.from("conversation_members").update({ muted: v } as never).match({ conversation_id: convId, user_id: meId })
    if (error) {
      setMuted(!v)
      toast.error(error.message)
    } else toast.success(t(v ? "chat.notificationsMuted" : "chat.notificationsUnmuted"))
  }

  const atts = messages.flatMap((m) => m.attachments ?? [])
  const legacy = messages.flatMap((m) => splitLegacy(m.content).images)
  const urls = useSignedUrls(atts)
  const media = [...legacy.map((u) => ({ key: u, src: u, name: t("chat.photo") })), ...atts.filter((a) => a.kind === "image").map((a) => ({ key: a.path, src: urls[a.path], name: a.name }))]
  const files = atts.filter((a) => a.kind === "file")
  const statusLive = user.status && (!user.statusExpiresAt || Date.parse(user.statusExpiresAt) > now)

  if (conversation.group)
    return (
      <aside data-chat-info className={panelClassName}>
        <div data-chat-info-header className={embedded ? "hidden" : "flex h-14 shrink-0 items-center justify-between border-b px-4"}>
          <span className="text-sm font-semibold">{t("chat.groupInfo")}</span>
          <Button variant="ghost" size="icon-sm" onClick={onClose} aria-label={t("common.close")}>
            <X />
          </Button>
        </div>
        <div className="flex flex-col items-center gap-1 px-4 pt-6 text-center">
          {conversation.group.avatarUrl ? <UserAvatar user={{ username: conversation.group.title, name: conversation.group.title, avatarUrl: conversation.group.avatarUrl }} size="lg" className="size-16"/> : <span className="grid size-16 place-items-center rounded-full bg-subtle"><Users2 className="size-7 text-muted-foreground"/></span>}
          <p className="mt-2 font-semibold">{conversation.group.title}</p>
          <p className="text-sm text-muted-foreground">{t("chat.members", { count: conversation.group.members.length + 1 })}</p>
          {conversation.group.description && <p className="mt-2 whitespace-pre-wrap text-sm text-muted-foreground [overflow-wrap:anywhere]">{conversation.group.description}</p>}
          {isCreator && <Button type="button" variant="ghost" size="sm" onClick={() => setEditGroupOpen(true)}>Редагувати групу</Button>}
          {editGroupOpen && <EditGroupDialog conversation={conversation} onClose={() => setEditGroupOpen(false)}/>}
        </div>
        <section className="mt-6 border-t px-2 py-3">
          <div className="flex items-center justify-between px-2">
            <h3 className="text-xs font-medium tracking-wider text-muted-foreground uppercase">{t("chat.participants")}</h3>
            {isCreator && (
              <Button type="button" variant="ghost" size="sm" onClick={() => setAddOpen(true)}>
                <UserPlus /> {t("chat.add")}
              </Button>
            )}
          </div>
          <ul className="mt-2 space-y-0.5">
            <li>
  {me ? (
    <Link href={`/${me.username}`} className="flex items-center gap-2.5 rounded-md px-1 py-1.5 text-sm transition-colors hover:bg-muted">
      <UserAvatar user={{ username: me.username, name: me.name, avatarUrl: me.avatarUrl }} size="md" className="size-8" />
      <span className="min-w-0 flex-1 truncate">
        <span className="block truncate font-medium">
          {t("chat.me")} <span className="font-normal text-muted-foreground">({me.name})</span>
        </span>
        <span className="block truncate text-xs text-muted-foreground">@{me.username}</span>
      </span>
    </Link>
  ) : (
    <span className="flex items-center gap-2.5 rounded-md px-1 py-1.5 text-sm">
      <UserAvatar user={{ username: meId, name: t("chat.me") }} size="md" className="size-8" />
      <span className="font-medium">{t("chat.me")}</span>
    </span>
  )}
</li>
            {conversation.group.members.map((m) => (
              <li key={m.id} className="flex items-center gap-1">
                <Link href={`/${m.username}`} className="flex min-w-0 flex-1 items-center gap-2.5 rounded-md px-1 py-1.5 text-sm transition-colors hover:bg-muted">
                  <UserAvatar user={m} size="md" className="size-8" />
                  <span className="min-w-0 flex-1 truncate">
                    <span className="flex items-center gap-1 font-medium">
                      {m.name} {m.verified && <VerifiedBadge className="size-3.5" />}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">@{m.username}</span>
                  </span>
                </Link>
                {isCreator && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={t("chat.removeMember", { name: m.name })}
                    title={t("chat.removeFromGroup")}
                    onClick={() => setKick({ id: m.id, name: m.name })}
                  >
                    <UserMinus />
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </section>
        <section className="grid gap-2 border-t px-4 py-4">
          <ChatWallpaperPicker wallpaper={wallpaper} />
          <ChatLibrary conversationId={convId} ownerId={meId}/>
        </section>
        <section className="mt-auto border-t px-4 py-4">
          {muted !== null && (
            <label className="flex items-center justify-between gap-3 py-2 text-sm">
              <span className="inline-flex items-center gap-2">
                <BellOff className="size-4" /> {t("chat.muteNotifications")}
              </span>
              <Switch checked={muted} onCheckedChange={(v) => void toggleMute(v)} />
            </label>
          )}
          <LeaveGroupButton convId={convId} />
        </section>
        <AddGroupMembersDialog
          open={addOpen}
          onOpenChange={setAddOpen}
          convId={convId}
          existingIds={[meId, ...conversation.group.members.map((m) => m.id)]}
        />
        <Dialog open={Boolean(kick)} onOpenChange={(v) => !v && !kicking && setKick(null)}>
          <DialogContent className="sm:max-w-sm">
            <DialogHeader>
              <DialogTitle>{t("chat.removeFromGroupTitle")}</DialogTitle>
              <DialogDescription>{t("chat.removeFromGroupDesc", { name: kick?.name ?? "" })}</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setKick(null)} disabled={kicking}>
                {t("common.cancel")}
              </Button>
              <Button variant="destructive" onClick={confirmKick} disabled={kicking}>
                {t("common.delete")}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </aside>
    )

  return (
    <aside
      data-chat-info
      data-chat-person-info
      data-profile-theme={!!user.profileTheme || undefined}
      style={profileThemeVars(user.profileTheme)}
      className={`${panelClassName} no-scrollbar`}
      onScroll={event => {
        if (avatarExpanded && event.currentTarget.scrollTop >= 4) setAvatarExpanded(false)
      }}
      onTouchStart={event => {
        if (!event.currentTarget.contains(event.target as Node)) return
        const touch = event.touches[0]
        pullStart.current = event.currentTarget.scrollTop < 4 && event.touches.length === 1
          ? { x: touch.clientX, y: touch.clientY }
          : null
      }}
      onTouchCancel={() => { pullStart.current = null }}
      onTouchEnd={event => {
        const start = pullStart.current
        pullStart.current = null
        const touch = event.changedTouches[0]
        if (!start || !touch) return
        const dy = touch.clientY - start.y
        if (Math.abs(dy) < 32 || Math.abs(dy) < Math.abs(touch.clientX - start.x) * 1.5) return
        lastAvatarGesture.current = performance.now()
        setAvatarExpanded(dy > 0)
      }}
      onWheel={event => {
        if (event.ctrlKey || !event.currentTarget.contains(event.target as Node) || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return
        if (event.deltaY > 0 && avatarExpanded) {
          lastAvatarGesture.current = performance.now()
          setAvatarExpanded(false)
        } else if (event.deltaY < 0 && !avatarExpanded && event.currentTarget.scrollTop < 4 && performance.now() - lastAvatarGesture.current >= 300) {
          lastAvatarGesture.current = performance.now()
          setAvatarExpanded(true)
        }
      }}
      onClickCapture={event => {
        if (event.detail > 0 && performance.now() - lastAvatarGesture.current < 200 && (event.target as HTMLElement).closest("[data-chat-profile-avatar]")) event.stopPropagation()
      }}
      onKeyDown={event => {
        if (!["ArrowUp", "ArrowDown"].includes(event.key) || !(event.target as HTMLElement).closest("[data-chat-profile-avatar]")) return
        event.preventDefault()
        setAvatarExpanded(event.key === "ArrowUp")
      }}
    >
      <div data-chat-info-header className={embedded ? "hidden" : "flex h-14 shrink-0 items-center justify-between border-b px-4"}>
        <span className="text-sm font-semibold">{t("chat.info")}</span>
        <Button variant="ghost" size="icon-sm" onClick={onClose} aria-label={t("common.close")}>
          <X />
        </Button>
      </div>
      <ChatProfileAvatar key={user.avatarUrl ?? user.id} user={user} expanded={avatarExpanded} />
      <div className="flex shrink-0 flex-col items-center gap-1 px-4 text-center">
        <p className="mt-2 flex flex-wrap items-center justify-center gap-1 font-semibold wrap-anywhere">
          {user.name} {user.verified && <VerifiedBadge />}
        </p>
        <p className="text-sm text-muted-foreground">@{user.username}</p>
        {statusLive && (
          <p className="mt-2 inline-flex max-w-full items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs">
            {isStatusIconKey(user.statusIcon) && <StatusIcon icon={user.statusIcon} className="size-3.5" />}
            <span className="truncate">{user.status}</span>
          </p>
        )}
        {user.bio && <ProfileBio text={user.bio} name={user.name} />}
        <p className="mt-2 text-xs text-muted-foreground">
          {mutual === null ? "" : mutual === 0 ? t("chat.mutualNone") : t("chat.mutualCount", { count: mutual })}
        </p>
        <Button asChild variant="outline" size="sm" className="mt-3">
          <Link href={`/${user.username}`}>{t("chat.profile")}</Link>
        </Button>
      </div>

      <section className="mt-4 border-t px-4 py-4">
        <div className="mb-4 grid gap-2">
          <ChatWallpaperPicker wallpaper={wallpaper} />
          <ChatLibrary conversationId={convId} ownerId={meId}/>
        </div>
        <h3 className="text-xs font-medium tracking-wider text-muted-foreground uppercase">{t("chat.media")}</h3>
        {media.length ? (
          <div className="mt-3 grid grid-cols-3 gap-1">
            {media.slice(-30).reverse().map((m) =>
              m.src ? (
                <PhotoTrigger key={m.key} src={m.src} name={m.name} className="block aspect-square w-full cursor-zoom-in overflow-hidden rounded-md bg-muted">
                  {/* eslint-disable-next-line @next/next/no-img-element -- підписані URL */}
                  <img src={m.src} alt="" loading="lazy" className="size-full object-cover" />
                </PhotoTrigger>
              ) : (
                <div key={m.key} className="aspect-square animate-pulse rounded-md bg-muted" />
              ),
            )}
          </div>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">{t("chat.noMedia")}</p>
        )}
        {files.length > 0 && (
          <>
            <h3 className="mt-5 text-xs font-medium tracking-wider text-muted-foreground uppercase">{t("chat.files")}</h3>
            <ul className="mt-2 space-y-1">
              {files.slice(-20).reverse().map((f) => (
                <li key={f.path}>
                  <CachedDownload name={f.name} url={urls[f.path] ? `${urls[f.path]}&download=${encodeURIComponent(f.name)}` : undefined} className="flex items-center justify-between gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-muted">
                    <span className="truncate">{f.name}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">{formatBytes(f.size)}</span>
                  </CachedDownload>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <section className="border-t px-4 py-4">
        {muted !== null && (
          <label className="flex items-center justify-between gap-3 py-2 text-sm">
            <span className="inline-flex items-center gap-2">
              <BellOff className="size-4" /> {t("chat.muteNotifications")}
            </span>
            <Switch checked={muted} onCheckedChange={(v) => void toggleMute(v)} />
          </label>
        )}
        <button type="button" onClick={() => block(user, !blocked)} className="flex min-h-10 w-full items-center gap-2 rounded-xl px-2 py-2 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
          <Ban className="size-4" /> {t(blocked ? "chat.unblock" : "chat.block")} @{user.username}
        </button>
        <button type="button" onClick={() => setReportOpen(true)} className="flex min-h-10 w-full items-center gap-2 rounded-xl px-2 py-2 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
          <Flag className="size-4" /> {t("chat.report")}
        </button>
      </section>
      <ReportDialog open={reportOpen} onOpenChange={setReportOpen} targetType="profile" targetId={user.id} subject={t("chat.profileSubject", { username: user.username })} />
    </aside>
  )
}

function ChatProfileAvatar({ user, expanded }: { user: User; expanded: boolean }) {
  const [failed, setFailed] = useState(false)
  const src = user.avatarUrl && !failed ? hiResAvatarUrl(user.avatarUrl) : null

  return (
    <div data-chat-profile-avatar data-expanded={expanded}>
      {src ? (
        <PhotoTrigger src={src} name={user.name} caption={`@${user.username}`} className="chat-avatar-photo">
          {/* eslint-disable-next-line @next/next/no-img-element -- external profile photos retain their aspect ratio */}
          <img src={src} alt="" referrerPolicy="no-referrer" onError={() => setFailed(true)} />
        </PhotoTrigger>
      ) : (
        <span className="chat-avatar-photo" aria-hidden="true" style={{ backgroundImage: avatarGradient(user.username) }} />
      )}
    </div>
  )
}

function LeaveGroupButton({ convId }: { convId: string }) {
  const { t } = useI18n()
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const leave = () =>
    startTransition(async () => {
      const res = await leaveGroup(convId)
      if (res.ok) {
        toast(t("chat.leaveGroupToast"))
        router.push("/messages")
        router.refresh()
      } else toast.error(res.error)
    })
  return (
    <button type="button" onClick={leave} disabled={pending} className="flex w-full items-center gap-2 rounded-md py-2 text-sm text-destructive hover:underline disabled:opacity-50">
      <LogOut className="size-4" /> {t("chat.leaveGroup")}
    </button>
  )
}

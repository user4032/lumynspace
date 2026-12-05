"use client"

import Image from "@/components/media-image"
import Link from "next/link"
import { useEffect, useRef, useState } from "react"
import { motion, useReducedMotion } from "framer-motion"
import type { Community, CommunityRole, Post, User } from "@/types"
import {
  Ban,
  CalendarDays,
  Flag,
  Link2,
  Lock,
  Mail,
  MapPin,
  MoreHorizontal,
  Pencil,
  Quote,
  Repeat2,
  Timer,
  VolumeX,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { CommunityIcon } from "@/components/community-icon"
import { UserAvatar } from "@/components/user-avatar"
import { VerifiedBadge } from "@/components/verified-badge"
import { StatusIcon, isStatusIconKey } from "@/components/status-icon"
import { Composer } from "@/components/feed/composer"
import { PostCard } from "@/components/feed/post-card"
import { PhotoTrigger } from "@/components/feed/photo-trigger"
import { PhotoLightbox, usePhotoLightbox } from "@/components/feed/photo-lightbox"
import { formatCount, formatFullDate, formatJoined, plural } from "@/lib/format"
import { Hint } from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"
import { accentVars, DEFAULT_ACCENT } from "@/lib/accent"
import { profileThemeAmbientVars, profileThemeVars } from "@/lib/profile-theme"
import { remainingLabel } from "@/lib/glow"
import { useNow } from "@/hooks/useNow"
import { useMe, useViewer, viewerActions } from "@/lib/viewer-store"
import { useModeration } from "@/components/moderation/use-moderation"
import { ReportDialog } from "@/components/moderation/report-dialog"
import { CloseFriendsIcon } from "@/components/icons"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { toast } from "sonner"
import { setCloseFriend } from "@/lib/actions/viewer"
import { isMockMode } from "@/lib/env"
import { FollowButton } from "./follow-button"
import { profilePostFeature, type ProfileFeatureItem } from "@/lib/profile-feature"
import { ProfileFeatured } from "./profile-featured"
import { ProfileBanner } from "./profile-banner"
import { ProfileBio } from "./profile-bio"
import { profileWebsite } from "@/lib/profile-details"
import { TopFour } from "./profile-widgets"
import { AudioCard } from "@/components/audio-card"
import { useDemoProfileTrack } from "@/lib/demo-profile-track"
import { profileTrackUrl } from "@/lib/profile-track"
import { LastfmNow } from "./lastfm-now"
import { useI18n } from "@/lib/i18n/context"

type Tab = "wall" | "replies" | "reposts" | "photos" | "friends" | "communities"
const COMMUNITY_ROLE_LABEL: Record<CommunityRole, string> = {
  owner: "Власник",
  admin: "Адмін",
  mod: "Модератор",
  member: "Учасник",
}
const TABS: { value: Tab; label: string }[] = [
  { value: "wall", label: "Стіна" },
  { value: "replies", label: "" },
  { value: "reposts", label: "Репости" },
  { value: "photos", label: "Фото" },
  { value: "friends", label: "Друзі" },
  { value: "communities", label: "Спільноти" },
]

function Stat({ value, label, href }: { value: number; label: string; href?: string }) {
  const content = (
    <span className="text-sm">
      <span data-public-count className="font-semibold text-foreground tabular">{formatCount(value)}</span>{" "}
      <span className="text-muted-foreground">{label}</span>
    </span>
  )
  if (href) {
    return (
      <Link href={href} className="hover:underline">
        {content}
      </Link>
    )
  }
  return content
}

function ProfileMenu({ user }: { user: User }) {
  const { mute, block } = useModeration()
  const { closeFriends, muted } = useViewer()
  const [reportOpen, setReportOpen] = useState(false)
  const isClose = closeFriends.includes(user.id)
  const isMuted = muted.includes(user.id)
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="secondary" size="icon-sm" className="rounded-full" aria-label="Ще">
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-60">
          <DropdownMenuItem
            onSelect={() => {
              viewerActions.toggle("closeFriends", user.id, !isClose)
              void setCloseFriend(user.id, !isClose)
              toast(isClose ? `@${user.username} більше не в близьких` : `@${user.username} тепер у близьких друзях`, {
                description: isClose ? undefined : "Бачитиме дописи із зеленою позначкою. Сповіщення не надсилаємо.",
              })
            }}
          >
            <CloseFriendsIcon className="text-close" /> {isClose ? "Прибрати з близьких" : "Додати в близькі друзі"}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => mute(user, !isMuted)}>
            <VolumeX /> {isMuted ? "Повернути у стрічку" : `Заглушити @${user.username}`}
          </DropdownMenuItem>
          <DropdownMenuItem variant="destructive" onSelect={() => block(user, true)}>
            <Ban /> Заблокувати
          </DropdownMenuItem>
          <DropdownMenuItem variant="destructive" onSelect={() => setReportOpen(true)}>
            <Flag /> Поскаржитися
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <ReportDialog open={reportOpen} onOpenChange={setReportOpen} targetType="profile" targetId={user.id} subject={`профіль @${user.username}`} />
    </>
  )
}

function GateCard({ icon, title, text, action }: { icon: React.ReactNode; title: string; text: string; action?: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-col items-center px-6 py-16 text-center"
    >
      <span className="mb-4 grid size-14 place-items-center rounded-2xl border bg-card text-muted-foreground">{icon}</span>
      <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
      <p className="mt-1.5 max-w-sm text-sm text-muted-foreground">{text}</p>
      {action && <div className="mt-5">{action}</div>}
    </motion.div>
  )
}

export function ProfileView({
  user: serverUser,
  isMe,
  following = false,
  requested = false,
  posts,
  replies = [],
  reposts = [],
  friends,
  top4Users = [],
  featured,
  featureProjects = [],
  photos,
  communities,
}: {
  user: User
  isMe: boolean
  following?: boolean
  requested?: boolean
  posts: Post[]
  replies?: Post[]
  reposts?: Post[]
  friends: User[]
  top4Users?: User[]
  featured?: ProfileFeatureItem
  featureProjects?: ProfileFeatureItem[]
  photos: string[]
  communities: Community[]
}) {
  const { t: translate } = useI18n()
  const reducedMotion = useReducedMotion()
  const me = useMe()
  const user = isMe && (isMockMode || me.id === serverUser.id) ? me : serverUser
  const { blocked, people = [] } = useViewer()
  const { block } = useModeration()
  const now = useNow()
  const [tab, setTab] = useState<Tab>("wall")
  const [wall, setWall] = useState(posts)
  const { index: photoIndex, shared, sources, open: openPhoto, close: closePhoto, viewer: photoViewer, restoreFocus } = usePhotoLightbox()
  const gallery = useRef<HTMLDivElement>(null)
  const heroEnd = useRef<HTMLSpanElement>(null)
  const [compact, setCompact] = useState(false)

  useEffect(() => {
    if (!heroEnd.current) return
    const desktop = document.documentElement.hasAttribute("data-lumyn-desktop")
    const offset = desktop ? 48 : 56
    const observer = new IntersectionObserver(([entry]) => {
      setCompact(!entry.isIntersecting && entry.boundingClientRect.bottom <= offset)
    }, { rootMargin: `-${offset}px 0px 0px` })
    observer.observe(heroEnd.current)
    return () => observer.disconnect()
  }, [])
  const featurePosts = isMe ? wall.filter(post => post.audience === "public" && post.mode === "permanent" && !post.replyTo && !post.id.startsWith("local-")).map(profilePostFeature) : []
  const demoFeatured = isMockMode && isMe ? featurePosts.find(post => post.id === user.widgets?.featured?.id) : undefined
  const photoList = isMockMode ? [...photos, ...photos] : photos
  const localTrack = useDemoProfileTrack(isMockMode ? user.id : undefined)
  const storedTrack = user.widgets?.profile_track
  const track = localTrack ?? (storedTrack && { title: storedTrack.title, artist: storedTrack.artist, src: profileTrackUrl(storedTrack.path), cover: storedTrack.cover ? profileTrackUrl(storedTrack.cover) : undefined })
  const isBlocked = !isMe && blocked.includes(user.id)
  const locked = !isMe && user.isPrivate && !following
  const accent = user.accentColor ?? DEFAULT_ACCENT
  const statusLive = user.status && (!user.statusExpiresAt || Date.parse(user.statusExpiresAt) > now)

  return (
    <div data-profile-page style={{ ...accentVars(accent), ...profileThemeAmbientVars(user.profileTheme) }} className="[--brand:var(--accent-user)] [--brand-foreground:var(--accent-user-fg)]">
      <div className="profile-hero" data-themed={!!user.profileTheme || undefined}>
      <span ref={heroEnd} className="profile-hero-end" aria-hidden="true" />
      <section data-profile-theme={!!user.profileTheme || undefined} style={profileThemeVars(user.profileTheme)}>
      <ProfileBanner style={user.bannerStyle ?? "aurora"} coverUrl={user.coverUrl} themed={!!user.profileTheme} photoCaption={`@${user.username}`} />

      <div className="px-4 pb-4">
        <div className="flex items-end justify-between">
          <span className="relative z-10 -mt-14">
            <span
              aria-hidden
              className="absolute -inset-1.5 rounded-full opacity-70 blur-md"
              style={{ background: "conic-gradient(from 140deg, var(--accent-user), transparent 40%, var(--accent-user))" }}
            />
            {user.avatarUrl ? (
              <PhotoTrigger src={user.avatarUrl} name={user.name} label={translate("profile.openAvatar")} caption={`@${user.username}`} className="relative block cursor-zoom-in rounded-full focus-visible:ring-2 focus-visible:ring-ring">
                <UserAvatar user={user} size="2xl" className="block size-[108px] rounded-full ring-4 ring-background" showOnline={!isBlocked} accentColor={accent} />
              </PhotoTrigger>
            ) : <UserAvatar user={user} size="2xl" className="relative size-[108px] rounded-full ring-4 ring-background" showOnline={!isBlocked} accentColor={accent} />}
          </span>
          <div className="flex items-center gap-2 pt-3">
            {isMe ? (
              <Button variant="secondary" size="sm" asChild className="rounded-full">
                <Link href="/settings">
                  <Pencil /> Редагувати профіль
                </Link>
              </Button>
            ) : isBlocked ? (
              <Button variant="secondary" size="sm" className="rounded-full" onClick={() => block(user, false)}>
                Розблокувати
              </Button>
            ) : (
              <>
                <ProfileMenu user={user} />
                {!locked && (
                  <Button variant="secondary" size="icon-sm" asChild className="rounded-full" aria-label="Написати">
                    <Link href={`/messages/${user.username}`}>
                      <Mail />
                    </Link>
                  </Button>
                )}
                <FollowButton userId={user.id} initial={following} requested={requested} isPrivate={user.isPrivate} accent />
              </>
            )}
          </div>
        </div>

        <div className="mt-3">
          <h1 className="flex items-center gap-1.5 text-[22px] leading-tight font-semibold tracking-[-0.02em]">
            <span className="min-w-0 wrap-anywhere">{user.name}</span>
            {user.verified && <VerifiedBadge className="size-[18px]" />}
            {user.isPrivate && <Lock className="size-4 text-muted-foreground" aria-label="Приватний акаунт" />}
          </h1>
          <p className="text-sm text-muted-foreground">@{user.username}</p>
        </div>

        {statusLive && !isBlocked && (
          <motion.p
            layout
            className="mt-3 inline-flex max-w-full items-center gap-2 rounded-full border px-3 py-1.5 text-sm"
            style={{
              borderColor: "color-mix(in oklab, var(--accent-user) 35%, var(--border))",
              background: "color-mix(in oklab, var(--accent-user) 8%, transparent)",
            }}
          >
            {isStatusIconKey(user.statusIcon) ? (
              <StatusIcon icon={user.statusIcon} className="size-3.5 text-current" />
            ) : (
              <Quote className="size-3.5 shrink-0 text-[var(--accent-user)]" />
            )}
            <span className="truncate">{user.status}</span>
            {user.statusExpiresAt && (
              <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[11px] text-muted-foreground">
                <Timer className="size-3" /> {remainingLabel(user.statusExpiresAt, now)}
              </span>
            )}
          </motion.p>
        )}

        {!isBlocked && user.bio && <ProfileBio text={user.bio} name={user.name} />}

        {!isBlocked && (
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-muted-foreground">
            {user.location && (
              <span className="inline-flex min-w-0 max-w-full items-start gap-1.5 wrap-anywhere">
                <MapPin className="mt-0.5 size-4 shrink-0" /> {user.location}
              </span>
            )}
            {user.website && profileWebsite(user.website) && (
              <a href={profileWebsite(user.website)!} target="_blank" rel="noopener noreferrer nofollow ugc" className="inline-flex min-w-0 max-w-full items-start gap-1.5 text-[var(--accent-user)] hover:underline">
                <Link2 className="mt-0.5 size-4 shrink-0" /><span className="min-w-0 wrap-anywhere">{user.website.replace(/^https?:\/\//i, "").replace(/\/$/, "")}</span>
              </a>
            )}
            <Hint content={formatFullDate(user.joinedAt)}><span tabIndex={0} className="group/joindate inline-flex items-center gap-1.5">
              <CalendarDays className="size-4" /> На Lumyn з {formatJoined(user.joinedAt)}
            </span></Hint>
          </div>
        )}

        {!isBlocked && (
          <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1">
            <span className="flex items-baseline gap-1.5 text-sm">
              <span data-public-count className="font-semibold tabular text-foreground">{formatCount(user.postsCount)}</span>
              <span className="text-muted-foreground">{plural(user.postsCount, ["допис", "дописи", "дописів"])}</span>
            </span>
            <Stat value={user.followers} label={plural(user.followers, ["читач", "читачі", "читачів"])} href={`/${user.username}/followers`} />
            <Stat value={user.following} label="читає" href={`/${user.username}/following`} />
          </div>
        )}

        {!isBlocked && !locked ? (
          <div className="mt-4 grid gap-2 empty:hidden sm:grid-cols-[1.3fr_1fr]">
            <TopFour ids={user.widgets?.top4} pool={[...top4Users, ...friends, ...(isMe ? people : [])]} />
            {track && <AudioCard variant="status" key={track.src} trackId={localTrack?.id ?? `profile:${user.id}:${storedTrack?.path ?? track.title}`} {...track} />}
            <LastfmNow handle={user.username} />
          </div>
        ) : null}
      </div>

      </section>
      </div>
      {isBlocked ? (
        <div className="border-t">
          <GateCard
            icon={<Ban className="size-6" />}
            title={`Ви заблокували @${user.username}`}
            text="Ви не бачите дописів одне одного, не можете писати й підписуватися. Людина не отримує про це сповіщення."
          />
        </div>
      ) : locked ? (
        <div className="border-t">
          <GateCard
            icon={<Lock className="size-6" />}
            title="Це приватний акаунт"
            text={`Дописи @${user.username} бачать лише схвалені читачі. Надішліть запит — і чекайте на відповідь.`}
          />
        </div>
      ) : (
        <>
          <div className="profile-navigation sticky z-20">
            <div className="profile-compact" data-visible={compact} inert={!compact}>
              <UserAvatar user={user} size="sm" accentColor={accent} />
              <span className="min-w-0 truncate text-sm font-semibold">{user.name}</span>
              {user.verified && <VerifiedBadge shimmer={false} className="size-4 shrink-0" />}
            </div>
            <div role="tablist" className="flex w-full overflow-x-auto border-b bg-background/90 backdrop-blur-md no-scrollbar">
              {TABS.map((tabItem) => (
                <button
                  key={tabItem.value}
                  role="tab"
                  aria-selected={tab === tabItem.value}
                  onClick={() => setTab(tabItem.value)}
                  className={cn(
                    "relative h-12 min-w-[72px] flex-1 px-2 text-sm font-medium whitespace-nowrap transition-colors hover:bg-subtle",
                    tab === tabItem.value ? "text-foreground" : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {tabItem.value === "replies" ? translate("profile.tab.replies") : tabItem.label}
                  {tab === tabItem.value && (
                    <motion.span
                      layoutId={reducedMotion ? undefined : "profile-tab"}
                      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                      className="absolute inset-x-6 bottom-0 h-[2px] rounded-full bg-[var(--accent-user)]"
                    />
                  )}
                </button>
              ))}
            </div>
          </div>

          {tab === "wall" && (
            <>
              <ProfileFeatured key={user.id} item={featured ?? demoFeatured} options={[...featurePosts, ...featureProjects]} owner={isMe} ownerId={user.id} />
              {isMe && (
                <Composer
                  compact
                  placeholder="Що нового?"
                  onPublish={(p) => setWall((w) => [p, ...w])}
                  onSettled={(localId, saved) =>
                    setWall((w) => (saved ? w.map((p) => (p.id === localId ? saved : p)) : w.filter((p) => p.id !== localId)))
                  }
                />
              )}
              {wall.length === 0 && (
                <GateCard icon={<Pencil className="size-6" />} title="Поки тихо" text="Тут з'являться дописи." />
              )}
              {wall.map((p, i) => (
                <PostCard key={p.clientKey ?? p.id} post={p} index={i} />
              ))}
            </>
          )}

          {tab === "replies" && (
            <>
              {replies.length === 0 && (
                <GateCard icon={<Quote className="size-6" />} title={translate("profile.repliesEmptyTitle")} text={translate("profile.repliesEmptyBody")} />
              )}
              {replies.map((p, i) => (
                <PostCard key={p.clientKey ?? p.id} post={p} index={i} />
              ))}
            </>
          )}

          {tab === "reposts" && (
            <>
              {reposts.length === 0 && (
                <GateCard
                  icon={<Repeat2 className="size-6" />}
                  title="Репостів поки немає"
                  text={isMe ? "Тут з'являться дописи, які ви поширили." : "Ця людина ще нічого не поширювала."}
                />
              )}
              {reposts.map((p, i) => (
                <PostCard key={p.clientKey ?? p.id} post={p} index={i} />
              ))}
            </>
          )}

          {tab === "photos" && (
            <div ref={gallery} className="grid grid-cols-3 gap-1 p-1">
              {photos.length === 0 && !isMockMode && (
                <div className="col-span-3">
                  <GateCard icon={<Pencil className="size-6" />} title="Фото поки немає" text="Тут з'являться фото з дописів." />
                </div>
              )}
              {photoList.map((src, i) => (
                <button
                  key={i}
                  type="button"
                  aria-label={`Відкрити фото ${i + 1}`}
                  data-photo-index={i}
                  onClick={event => openPhoto(i, event.currentTarget, gallery.current)}
                  className="relative aspect-square cursor-zoom-in overflow-hidden bg-muted"
                >
                  <Image src={src} alt="" fill sizes="220px" unoptimized={!isMockMode} className="object-cover" />
                </button>
              ))}
            </div>
          )}

          {tab === "photos" && photoIndex !== null && photoList[photoIndex] && (
            <PhotoLightbox photos={photoList.map(url => ({ url }))} index={photoIndex} shared={shared} sources={sources} viewerRef={photoViewer} onClose={closePhoto} onRestoreFocus={restoreFocus} />
          )}

          {tab === "friends" && friends.length === 0 && (
            <GateCard icon={<Pencil className="size-6" />} title="Поки нікого" text={isMe ? "Тут будуть люди, яких ви читаєте." : "Тут будуть люди, яких читає ця людина."} />
          )}
          {tab === "communities" && communities.length === 0 && (
            <GateCard icon={<Pencil className="size-6" />} title="Спільнот поки немає" text={isMe ? "Тут будуть спільноти, у які ви вступили." : "Ця людина ще не вступила в жодну спільноту."} />
          )}
          {tab === "friends" && (
            <ul>
              {friends.map((f) => (
                <li key={f.id} className="flex items-center gap-3 border-b px-4 py-3">
                  <Link href={`/${f.username}`} className="flex min-w-0 flex-1 items-center gap-3">
                    <UserAvatar user={f} size="lg" showOnline accentColor={f.accentColor} />
                    <span className="min-w-0">
                      <span className="flex items-center gap-1 text-sm font-medium">
                        {f.name} {f.verified && <VerifiedBadge className="size-3.5" />}
                      </span>
                      <span className="block truncate text-xs text-muted-foreground">{f.status || `@${f.username}`}</span>
                    </span>
                  </Link>
                  <Button variant="secondary" size="xs" asChild>
                    <Link href={`/messages/${f.username}`}>Написати</Link>
                  </Button>
                </li>
              ))}
            </ul>
          )}

          {tab === "communities" && (
            <ul>
              {communities.map((c) => (
                <li key={c.id}>
                  <Link href={`/c/${c.slug}`} className="flex items-center gap-3 border-b px-4 py-3 transition-colors hover:bg-subtle">
                    <CommunityIcon community={c} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium">{c.name}</span>
                      <span className="block text-xs text-muted-foreground">
                        {formatCount(c.members)} {plural(c.members, ["учасник", "учасники", "учасників"])}
                      </span>
                    </span>
                    {c.role && c.role !== "member" && <Badge variant="outline">{COMMUNITY_ROLE_LABEL[c.role]}</Badge>}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  )
}

export function ProfileSkeleton() {
  return (
    <div aria-hidden>
      <div className="shimmer h-[180px] sm:h-[210px]" />
      <div className="px-4 pb-4">
        <div className="shimmer -mt-14 size-[108px] rounded-full ring-4 ring-background" />
        <div className="mt-3 space-y-2">
          <div className="shimmer h-6 w-44 rounded" />
          <div className="shimmer h-4 w-24 rounded" />
          <div className="shimmer mt-4 h-8 w-72 rounded-md" />
          <div className="shimmer h-4 w-full rounded" />
          <div className="shimmer h-4 w-2/3 rounded" />
        </div>
      </div>
    </div>
  )
}

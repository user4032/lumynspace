"use client"

import Link from "next/link"
import { createContext, useContext } from "react"
import { HelpCircle, SlidersHorizontal, TrendingUp, UserPlus, Users } from "lucide-react"
import type { Post, PostReason } from "@/types"
import { GLOW, remainingMs } from "@/lib/glow"
import { cn } from "@/lib/utils"
import { CloseFriendsIcon, SparkIcon } from "@/components/icons"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { Button } from "@/components/ui/button"
import { useI18n } from "@/lib/i18n/context"
import type { MessageKey } from "@/lib/i18n/messages"

/** Відкрити тюнер стрічки з будь-якої картки («чому я це бачу» → «Налаштувати») */
export const FeedTunerContext = createContext<{ open: () => void } | null>(null)

const REASON_TEXT: Record<
  PostReason["type"],
  { shortKey: MessageKey; longKey: MessageKey }
> = {
  friend_light: { shortKey: "post.reason.friendLight", longKey: "post.reason.friendLightLong" },
  community_popular: { shortKey: "post.reason.communityPopular", longKey: "post.reason.communityPopularLong" },
  new_author: { shortKey: "post.reason.newAuthor", longKey: "post.reason.newAuthorLong" },
  popular: { shortKey: "post.reason.popular", longKey: "post.reason.popularLong" },
}

const REASON_ICON = { friend_light: SparkIcon, community_popular: Users, new_author: UserPlus, popular: TrendingUp }

/** «Чому я це бачу» — чип над рекомендованим дописом */
export function ReasonChip({ reason, onHide }: { reason: PostReason; onHide: () => void }) {
  const tuner = useContext(FeedTunerContext)
  const { t } = useI18n()
  const text = REASON_TEXT[reason.type]
  const Icon = REASON_ICON[reason.type]
  const vars =
    reason.type === "friend_light"
      ? { name: reason.actor?.name.split(" ")[0] ?? t("common.friend") }
      : reason.type === "community_popular"
        ? { name: reason.community?.name ?? t("common.community") }
        : undefined
  return (
    <Popover>
      <PopoverTrigger
        onClick={(e) => e.stopPropagation()}
        className="group/reason inline-flex h-5 max-w-full items-center gap-1.5 rounded-full text-xs text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Icon className="size-3.5 shrink-0" />
        <span className="truncate">{t(text.shortKey, vars)}</span>
        <HelpCircle className="size-3 shrink-0 opacity-0 transition-opacity group-hover/reason:opacity-100" />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 p-3.5" onClick={(e) => e.stopPropagation()}>
        <p className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">{t("post.reason.why")}</p>
        <p className="text-sm leading-relaxed">{t(text.longKey)}</p>
        <div className="flex gap-2 pt-1">
          {tuner && (
            <Button size="xs" variant="secondary" onClick={tuner.open}>
              <SlidersHorizontal /> {t("post.reason.tune")}
            </Button>
          )}
          <Button size="xs" variant="ghost" onClick={onHide}>
            {t("post.reason.less")}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}

export function CloseFriendsChip() {
  const { t } = useI18n()
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="inline-flex h-5 items-center gap-1 rounded-full bg-close/12 px-2 text-[11px] font-medium text-close">
          <CloseFriendsIcon className="size-3" /> {t("post.closeFriends")}
        </span>
      </TooltipTrigger>
      <TooltipContent>{t("post.closeFriendsHint")}</TooltipContent>
    </Tooltip>
  )
}

/** «Glow · ще 7 год» у шапці допису */
export function GlowBadge({ post, now, className }: { post: Pick<Post, "expiresAt" | "lights">; now: number; className?: string }) {
  const { t } = useI18n()
  const left = Math.max(0, GLOW.permanentAt - post.lights)
  const ms = remainingMs(post.expiresAt, now)
  const label =
    ms === Infinity
      ? ""
      : ms <= 0
        ? t("glow.expired")
        : Math.round(ms / 60_000) < 60
          ? t("glow.remainingMinutes", { m: Math.round(ms / 60_000) })
          : t("glow.remainingHours", { h: Math.floor(ms / 3_600_000) })
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          className={cn(
            "inline-flex h-5 shrink-0 items-center gap-1 rounded-full border border-glow/30 bg-glow/10 px-1.5 font-mono text-[10.5px] font-medium text-glow tabular",
            className
          )}
        >
          <SparkIcon filled className="size-2.5" />
          <span suppressHydrationWarning>{label}</span>
        </span>
      </TooltipTrigger>
      <TooltipContent className="max-w-60 text-balance">
        {t("post.glow.tooltip", { perLight: GLOW.hoursPerLight, max: GLOW.maxHours })}
        {left > 0 ? ` ${t("post.glow.tooltipLeft", { left })}` : ""}
      </TooltipContent>
    </Tooltip>
  )
}

export function PermanentBadge() {
  const { t } = useI18n()
  return (
    <span className="inline-flex h-5 shrink-0 items-center gap-1 rounded-full border px-1.5 font-mono text-[10.5px] text-muted-foreground">
      <SparkIcon filled className="size-2.5 text-glow" /> {t("post.permanent")}
    </span>
  )
}

export function CommunityLink({ community }: { community: { slug: string; name: string } }) {
  return (
    <Link href={`/c/${community.slug}`} className="inline-flex items-center gap-1.5 hover:text-foreground hover:underline">
      <Users className="size-3.5" />
      {community.name}
    </Link>
  )
}

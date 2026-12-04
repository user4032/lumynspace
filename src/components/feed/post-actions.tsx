"use client"

import { useRouter } from "next/navigation"
import { useOptimistic, useState, useTransition } from "react"
import { AnimatePresence, motion } from "framer-motion"
import { BarChart3, Bookmark, Code2, Download, ImageIcon, Link2, MessageCircle, Repeat2, Send, Share } from "lucide-react"
import { toast } from "sonner"
import type { Post } from "@/types"
import { toggleBookmark, toggleRepost } from "@/lib/actions/posts"
import { useViewer, viewerActions } from "@/lib/viewer-store"
import { formatCount } from "@/lib/format"
import { cn } from "@/lib/utils"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { LightButton } from "./light-button"
import { useI18n } from "@/lib/i18n/context"
import { mediaActionStyles } from "@/components/ui/media-action-styles"
import { SharePostDialog } from "./share-post-dialog"

function AnimatedCount({ value, className }: { value: number; className?: string }) {
  const { locale } = useI18n()
  return (
    <span data-public-count className={cn("relative inline-flex h-4 min-w-[1ch] overflow-hidden text-[13px] tabular", className)}>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={value}
          initial={{ y: 8, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -8, opacity: 0 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
          className="leading-4"
        >
          {value > 0 ? formatCount(value, locale) : ""}
        </motion.span>
      </AnimatePresence>
    </span>
  )
}

function ActionButton({
  label,
  active,
  onClick,
  inert,
  children,
  className,
}: {
  label: string
  active?: boolean
  onClick?: () => void
  inert?: boolean
  children: React.ReactNode
  className?: string
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      inert={inert}
      onClick={(e) => {
        e.stopPropagation()
        onClick?.()
      }}
      className={cn(
        "group/action -ml-2 inline-flex h-8 items-center gap-1 rounded-full pr-2 text-muted-foreground transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className
      )}
    >
      {children}
    </button>
  )
}

export function ShareMenu({ post, iconClass, children, variant = "inline" }: { post: Post; iconClass?: string; children?: React.ReactNode; variant?: "inline" | "overlay" }) {
  const { t } = useI18n()
  const [chatOpen, setChatOpen] = useState(false)
  const copy = async () => {
    const url = `${window.location.origin}/post/${post.id}`
    await navigator.clipboard?.writeText(url).catch(() => {})
    toast.success(t("post.share.copied"))
  }
  const copyEmbed = async () => {
    const html = `<iframe src="${window.location.origin}/embed/${post.id}" width="550" height="320" style="border:0;border-radius:12px;overflow:hidden" loading="lazy" title="Допис у Lumyn"></iframe>`
    await navigator.clipboard?.writeText(html).catch(() => {})
    toast.success(t("post.share.embedCopied"))
  }
  return (
    <>
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={t("post.share")}
        onClick={(e) => e.stopPropagation()}
        className={variant === "overlay" ? mediaActionStyles.button : "group/action inline-flex h-8 items-center rounded-full text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"}
      >
        {children ?? (variant === "overlay" ? <>
          <span className={mediaActionStyles.circle}><Share className="size-6" /></span>
          <span className={cn(mediaActionStyles.caption, "text-[10px]")}>{t("post.share")}</span>
        </> : (
          <span className="rounded-full p-1.5 transition-colors group-hover/action:bg-muted">
            <Share className={iconClass} />
          </span>
        ))}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60" onClick={(e) => e.stopPropagation()}>
        <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">{t("post.share")}</DropdownMenuLabel>
        <DropdownMenuItem onSelect={() => setChatOpen(true)}><Send />Надіслати друзям</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => void copy()}>
          <Link2 /> {t("post.share.copyLink")}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => void copyEmbed()}>
          <Code2 /> {t("post.share.copyEmbed")}
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <a href={`/api/share/${post.id}?download=1`} download={`lumyn-${post.id}.png`} onClick={() => toast(t("post.share.preparing"))}>
            <Download /> {t("post.share.saveImage")}
          </a>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <a href={`/api/share/${post.id}`} target="_blank" rel="noreferrer">
            <ImageIcon /> {t("post.share.previewCard")}
          </a>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
    {chatOpen && <SharePostDialog post={post} onClose={() => setChatOpen(false)} />}
    </>
  )
}

type LightProps = { lights: number; lit: boolean; toggle: () => void | boolean; expired?: boolean; pending?: boolean }

export function PostActions({
  post,
  light,
  size = "md",
  views,
  onReply,
  preview = false,
}: {
  post: Post
  light: LightProps
  size?: "md" | "lg"
  views?: number
  onReply?: () => void
  preview?: boolean
}) {
  const router = useRouter()
  const { t } = useI18n()
  const [counts, setCounts] = useState({ reposts: post.reposts, reposted: post.reposted })
  const [optimistic, setOptimistic] = useOptimistic(counts)
  const [, startTransition] = useTransition()
  const saved = useViewer((s) => s.bookmarks.includes(post.id))

  const bookmark = () => {
    const next = !saved
    viewerActions.toggle("bookmarks", post.id, next)
    startTransition(async () => {
      const res = await toggleBookmark(post.id, next)
      if (!res.ok) {
        viewerActions.toggle("bookmarks", post.id, !next)
        toast.error(res.error)
      } else toast(next ? t("post.toast.saved") : t("post.toast.removed"))
    })
  }

  const reply = () => {
    if (onReply) onReply()
    else router.push(`/post/${post.id}?compose=1`)
  }

  const repost = () => {
    const next = { reposted: !counts.reposted, reposts: counts.reposts + (counts.reposted ? -1 : 1) }
    startTransition(async () => {
      setOptimistic(next)
      const res = await toggleRepost(post.id, next.reposted)
      if (res.ok) {
        setCounts(next)
        toast(next.reposted ? t("post.toast.reposted") : t("post.toast.repostUndone"))
      } else toast.error(res.error)
    })
  }

  const icon = size === "lg" ? "size-[19px]" : "size-[17px]"
  const hoverBg = "rounded-full p-1.5 transition-colors"

  return (
    <div className={cn("flex items-center justify-between", size === "lg" ? "max-w-none" : "max-w-[440px]")}>
      <ActionButton label={t("post.reply")} inert={preview} onClick={reply} className="hover:text-foreground">
        <span className={cn(hoverBg, "group-hover/action:bg-muted")}>
          <MessageCircle className={icon} />
        </span>
        <AnimatedCount value={post.replies} />
      </ActionButton>

      <ActionButton
        label={t("post.repost")}
        inert={preview}
        active={optimistic.reposted}
        onClick={repost}
        className={cn("hover:text-foreground", optimistic.reposted && "text-foreground")}
      >
        <motion.span
          className={cn(hoverBg, "group-hover/action:bg-muted")}
          animate={optimistic.reposted ? { rotate: [0, 180] } : { rotate: 0 }}
          transition={{ duration: 0.35, ease: "easeOut" }}
        >
          <Repeat2 className={icon} strokeWidth={optimistic.reposted ? 2.4 : 2} />
        </motion.span>
        <AnimatedCount value={optimistic.reposts} />
      </ActionButton>

      <LightButton
        postId={preview ? undefined : post.id}
        pending={light.pending}
        lit={light.lit}
        count={light.lights}
        onToggle={light.toggle}
        size={size}
        disabled={light.expired}
      />

      <ActionButton label={t("post.views")} inert={preview} className="hidden hover:text-foreground sm:inline-flex">
        <span className={cn(hoverBg, "group-hover/action:bg-muted")}>
          <BarChart3 className={icon} />
        </span>
        <AnimatedCount value={views ?? post.views ?? 0} />
      </ActionButton>

      <div inert={preview} className="flex items-center">
        <ActionButton
          label={t("post.save")}
          active={saved}
          onClick={bookmark}
          className={cn("ml-0 pr-0 hover:text-foreground", saved && "text-foreground")}
        >
          <span className={cn(hoverBg, "group-hover/action:bg-muted")}>
            <Bookmark className={icon} fill={saved ? "currentColor" : "none"} />
          </span>
        </ActionButton>
        <ShareMenu post={post} iconClass={icon} />
      </div>
    </div>
  )
}

"use client"

import { useEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"
import { hashString } from "@/lib/format"
import { frameActive } from "@/lib/frames"
import { accentVars } from "@/lib/accent"
import { hiResAvatarUrl } from "@/lib/avatar"
import { useOnlineStatus } from "@/hooks/useOnlineStatus"
import type { User } from "@/types"

const dots = {
  xs: "size-1.5 ring-1",
  sm: "size-2 ring-2",
  md: "size-2.5 ring-2",
  lg: "size-2.5 ring-2",
  xl: "size-3 ring-2",
  "2xl": "size-4 ring-[3px] right-[6%] bottom-[6%]",
} as const

const sizes = {
  xs: "size-5",
  sm: "size-7",
  md: "size-9",
  lg: "size-10",
  xl: "size-14",
  "2xl": "size-28",
} as const

const PALETTE: [string, string][] = [
  ["#ff6b6b", "#f7b267"],
  ["#4f8cff", "#7af0ff"],
  ["#a78bfa", "#f0abfc"],
  ["#22c55e", "#bef264"],
  ["#06b6d4", "#3b82f6"],
  ["#f43f5e", "#a855f7"],
  ["#f59e0b", "#ef4444"],
  ["#14b8a6", "#a3e635"],
  ["#6366f1", "#ec4899"],
  ["#0ea5e9", "#22d3ee"],
]

function mix(x: number) {
  x ^= x >>> 16
  x = Math.imul(x, 0x7feb352d)
  x ^= x >>> 15
  x = Math.imul(x, 0x846ca68b)
  x ^= x >>> 16
  return x >>> 0
}

export function avatarGradient(seed: string) {
  const [a, b] = PALETTE[mix(hashString(seed) + 132) % PALETTE.length]
  return `linear-gradient(135deg, ${a} 0%, ${b} 100%)`
}

export function UserAvatar({
  user,
  size = "lg",
  className,
  showOnline = false,
  frame,
  frameExpiresAt,
  borderless = false,
  accentColor,
}: {
  user: Pick<User, "username" | "name" | "avatarUrl" | "online"> & Partial<Pick<User, "id" | "frame" | "frameExpiresAt">>
  size?: keyof typeof sizes
  className?: string
  showOnline?: boolean
  frame?: string | null
  frameExpiresAt?: string | null
  borderless?: boolean
  accentColor?: string
}) {
  const [broken, setBroken] = useState<string | null>(null)
  const online = useOnlineStatus(user.id, user.online)
  const rawAvatar = user.avatarUrl ?? null
  const src = rawAvatar && broken !== rawAvatar ? hiResAvatarUrl(rawAvatar) : null
  const imgRef = useRef<HTMLImageElement>(null)
  useEffect(() => {
    const img = imgRef.current
    if (src && img?.complete && img.naturalWidth === 0) setBroken(rawAvatar)
  }, [src, rawAvatar])
  const [nowMs, setNowMs] = useState(0)
  useEffect(() => {
    const sync = () => setNowMs(Date.now())
    const first = setTimeout(sync, 0)
    const t = setInterval(sync, 60_000)
    return () => {
      clearTimeout(first)
      clearInterval(t)
    }
  }, [])
  const effFrame = frame ?? user.frame ?? null
  const activeFrame = effFrame && frameActive(effFrame, nowMs ? (frameExpiresAt ?? user.frameExpiresAt) : null) ? effFrame : null
  const frameStyle = accentColor ? accentVars(accentColor) : undefined
  const avatar = (
    <span className={cn("relative inline-flex shrink-0", sizes[size], className)} style={frameStyle}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element -- аватари з будь-яких доменів (GitHub, Google)
        <img
          ref={imgRef}
          src={src}
          alt=""
          referrerPolicy="no-referrer"
          onError={() => setBroken(rawAvatar)}
          className="size-full rounded-full object-cover"
        />
      ) : (
        <span
          role="img"
          aria-label={user.name}
          className="size-full rounded-full"
          style={{ backgroundImage: avatarGradient(user.username) }}
        />
      )}
      {!borderless && <span className="pointer-events-none absolute inset-0 rounded-full ring-1 ring-inset ring-foreground/10" />}
      {!activeFrame && showOnline && online && (
        <span className={cn("absolute right-0 bottom-0 rounded-full bg-emerald-500 ring-background", dots[size])} />
      )}
    </span>
  )
  if (!activeFrame) return avatar
  return (
    <span className={cn("avatar-frame shrink-0", `frame-${activeFrame}`)} style={frameStyle}>
      <span className="avatar-inner">{avatar}</span>
      {showOnline && online && (
        <span
          className={cn(
            "avatar-status absolute right-0 bottom-0 rounded-full bg-emerald-500 ring-background",
            dots[size],
          )}
        />
      )}
    </span>
  )
}

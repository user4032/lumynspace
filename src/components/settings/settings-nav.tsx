"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { motion, useReducedMotion } from "framer-motion"
import { Palette, Shield, ChartColumn, Frame, Monitor, HardDrive, type LucideIcon } from "lucide-react"
import { CloseFriendsIcon } from "@/components/icons"
import { cn } from "@/lib/utils"
import { useI18n } from "@/lib/i18n/context"
import type { MessageKey } from "@/lib/i18n/messages"
import { Hint } from "@/components/ui/tooltip"

type SettingsNavIcon = LucideIcon | typeof CloseFriendsIcon

export const SETTINGS_NAV: { href: string; labelKey: MessageKey; icon: SettingsNavIcon }[] = [
  { href: "/settings", labelKey: "settings.nav.profile", icon: Palette },
  { href: "/settings/frames", labelKey: "settings.nav.frames", icon: Frame },
  { href: "/settings/analytics", labelKey: "settings.nav.analytics", icon: ChartColumn },
  { href: "/settings/privacy", labelKey: "settings.nav.privacy", icon: Shield },
  { href: "/settings/devices", labelKey: "settings.nav.devices", icon: Monitor },
  { href: "/settings/storage", labelKey: "settings.nav.storage", icon: HardDrive },
  { href: "/settings/reports", labelKey: "settings.nav.reports", icon: Shield },
  { href: "/settings/close-friends", labelKey: "settings.nav.closeFriends", icon: CloseFriendsIcon },
]

export function SettingsNav() {
  const pathname = usePathname()
  const reducedMotion = useReducedMotion()
  const { t } = useI18n()
  return (
    <nav aria-label={t("settings.navAria")} className="no-scrollbar -mx-4 flex gap-1 overflow-x-auto px-4 md:sticky md:top-20 md:mx-0 md:h-fit md:flex-col md:gap-0.5 md:px-0">
      {SETTINGS_NAV.map((s) => {
        const active = pathname === s.href
        const Icon = s.icon
        return (
          <Link
            key={s.href}
            href={s.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "relative flex shrink-0 items-center gap-2 rounded-md px-3 py-1.5 text-sm transition-colors",
              active ? "font-medium text-foreground" : "text-muted-foreground hover:text-foreground"
            )}
          >
            {active && (
              <motion.span
                layoutId={reducedMotion ? undefined : "settings-nav"}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                className="absolute inset-0 rounded-md bg-muted"
              />
            )}
            <Icon className="relative size-4" />
            <span className="relative">{t(s.labelKey)}</span>
          </Link>
        )
      })}
    </nav>
  )
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  id,
  className,
}: {
  value: T
  options: { value: T; label: string; disabled?: boolean; hint?: string }[]
  onChange: (v: T) => void
  id: string
  className?: string
}) {
  return (
    <div role="radiogroup" className={cn("inline-flex flex-wrap gap-0.5 rounded-lg border bg-subtle p-0.5", className)}>
      {options.map((o) => {
        const active = o.value === value
        return (
          <Hint key={o.value} content={o.hint}><button
            type="button"
            role="radio"
            aria-checked={active}
            disabled={o.disabled}
            onClick={() => onChange(o.value)}
            className={cn(
              "relative rounded-md px-3 py-1 text-[13px] transition-colors disabled:cursor-not-allowed disabled:opacity-40",
              active ? "text-foreground" : "text-muted-foreground hover:text-foreground"
            )}
          >
            {active && (
              <motion.span
                layoutId={`seg-${id}`}
                transition={{ type: "spring", stiffness: 500, damping: 38 }}
                className="absolute inset-0 rounded-md bg-background shadow-sm ring-1 ring-border"
              />
            )}
            <span className="relative">{o.label}</span>
          </button></Hint>
        )
      })}
    </div>
  )
}

"use client"

import { useEffect, useRef, useState } from "react"
import { AnimatePresence, motion, useAnimate, useReducedMotion } from "framer-motion"
import { SparkIcon } from "@/components/icons"
import { formatCount } from "@/lib/format"
import { cn } from "@/lib/utils"
import { useI18n } from "@/lib/i18n/context"
import { Hint } from "@/components/ui/tooltip"
import { mediaActionStyles } from "@/components/ui/media-action-styles"
import { PostLightPeople } from "./post-light-people"

function makeSparks() {
  return Array.from({ length: 12 }, (_, i) => {
    const angle = Math.PI + (i + Math.random()) / 12 * Math.PI
    const radius = 25 + Math.random() * 48
    return {
      x: Math.cos(angle) * radius,
      y: Math.sin(angle) * radius - 8,
      spin: (Math.random() - 0.5) * 140,
      size: i % 3 === 0 ? 8 + Math.random() * 6 : 2 + Math.random() * 4,
      star: i % 3 === 0,
      color: ["#ffd268", "#ffa52d", "#fff4cd"][i % 3],
    }
  })
}

export function LightButton({
  lit,
  count,
  onToggle,
  postId,
  pending = false,
  size = "md",
  disabled = false,
  className,
  layout = "inline",
}: {
  lit: boolean
  count: number
  onToggle: () => void | boolean
  postId?: string
  pending?: boolean
  size?: "md" | "lg"
  disabled?: boolean
  className?: string
  layout?: "inline" | "stacked"
}) {
  const { t, locale } = useI18n()
  const reduce = useReducedMotion()
  const [scope, animate] = useAnimate<HTMLSpanElement>()
  const [sparks, setSparks] = useState<ReturnType<typeof makeSparks> | null>(null)
  const burstTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const prevLit = useRef(lit)
  useEffect(() => () => { if (burstTimer.current) clearTimeout(burstTimer.current) }, [])

  useEffect(() => {
    if (lit && !prevLit.current && !reduce && scope.current) {
      void animate(scope.current, { scale: 1.15 }, { duration: 0.09, ease: "easeOut" }).then(() =>
        animate(scope.current, { scale: 1 }, { type: "spring", stiffness: 500, damping: 15 })
      )
    }
    prevLit.current = lit
  }, [lit, reduce, animate, scope])

  const icon = layout === "stacked" ? "size-6" : size === "lg" ? "size-[20px]" : "size-[18px]"
  const showPeople = Boolean(postId && count > 0)
  const counter = (
    <span data-public-count className={cn(
      "relative inline-flex h-4 min-w-[1ch] overflow-hidden text-[13px] tabular",
      layout === "stacked" ? mediaActionStyles.caption : lit ? "text-glow" : "text-muted-foreground",
    )}>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span key={count} initial={reduce ? { opacity: 0 } : { y: 8, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
          exit={reduce ? { opacity: 0 } : { y: -8, opacity: 0 }} transition={{ duration: 0.2, ease: "easeOut" }} className="leading-4">
          {count > 0 || layout === "stacked" ? formatCount(count, locale) : ""}
        </motion.span>
      </AnimatePresence>
    </span>
  )

  const button = (
    <motion.button
      type="button"
      aria-label={disabled ? t("post.light.expired") : lit ? t("post.light.remove") : t("post.light.add")}
      aria-pressed={lit}
      aria-disabled={disabled || undefined}
      disabled={disabled}
      whileTap={reduce || disabled ? undefined : { scale: 0.9 }}
      onClick={(e) => {
        e.stopPropagation()
        if (disabled) return
        if (onToggle() === false || lit || reduce) return
        if (burstTimer.current) clearTimeout(burstTimer.current)
        setSparks(makeSparks())
        burstTimer.current = setTimeout(() => setSparks(null), 660)
      }}
      className={cn(
        "group/light inline-flex items-center gap-1 rounded-full outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
        layout === "stacked" ? mediaActionStyles.button : cn("h-8 hover:bg-muted/60", !showPeople && "pr-2"),
        lit ? "text-glow" : layout === "stacked" ? "text-white" : "text-muted-foreground hover:text-glow",
        disabled && "cursor-not-allowed opacity-50 hover:bg-transparent hover:text-muted-foreground",
        className
      )}
    >
      <span className={cn("relative inline-flex", layout === "stacked" ? mediaActionStyles.circle : "p-1.5", layout === "stacked" && lit && "border-glow/60 bg-amber-950/90 group-hover/media-action:bg-amber-900/90")}>
        {sparks && !reduce && (
          <span aria-hidden="true" className="pointer-events-none absolute inset-0 z-20 motion-reduce:hidden">
            {sparks.map((spark, i) => (
              <motion.span
                key={`${i}:${spark.x}`}
                className={cn("absolute top-1/2 left-1/2", !spark.star && "rounded-full bg-current")}
                style={{ width: spark.size, height: spark.size, margin: -spark.size / 2, color: spark.color }}
                initial={{ x: 0, y: 0, opacity: 1, scale: 0.4 }}
                animate={{ x: spark.x, y: [0, spark.y, spark.y + 12], opacity: [1, 1, 0], scale: [0.4, 1, 0.35], rotate: spark.spin }}
                transition={{ duration: 0.62, times: [0, 0.56, 1], ease: "easeOut" }}
              >
                {spark.star && <SparkIcon filled className="size-full" />}
              </motion.span>
            ))}
          </span>
        )}
        <span ref={scope} className="relative block">
          <SparkIcon filled={lit} className={icon} />
        </span>
      </span>
      {!showPeople && counter}
    </motion.button>
  )
  return (
    <span className={cn("inline-flex items-center", layout === "stacked" ? "flex-col gap-1.5" : "-ml-2")}>
      <Hint content={disabled ? t("post.light.expired") : undefined}>{button}</Hint>
      {postId && showPeople && (
        <PostLightPeople postId={postId} lit={lit}>
          <button type="button" data-public-count disabled={pending} aria-label={`${t("post.light.people")} · ${formatCount(count, locale)}`}
            title={t("post.light.people")} onClick={event => event.stopPropagation()}
            className={cn("grid min-w-5 place-items-center rounded-md px-1 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring", layout === "stacked" ? "min-h-5 text-white" : "h-8 pr-2")}>
            {counter}
          </button>
        </PostLightPeople>
      )}
    </span>
  )
}

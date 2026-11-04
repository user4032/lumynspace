"use client"

import { useEffect, useRef, useState } from "react"
import { AnimatePresence, motion, useAnimate, useReducedMotion } from "framer-motion"
import { SparkIcon } from "@/components/icons"
import { formatCount } from "@/lib/format"
import { cn } from "@/lib/utils"
import { useI18n } from "@/lib/i18n/context"
import { Hint } from "@/components/ui/tooltip"
import { mediaActionStyles } from "@/components/ui/media-action-styles"

const SPARKS = 8

export function LightButton({
  lit,
  count,
  onToggle,
  size = "md",
  disabled = false,
  className,
  layout = "inline",
}: {
  lit: boolean
  count: number
  onToggle: () => void
  size?: "md" | "lg"
  disabled?: boolean
  className?: string
  layout?: "inline" | "stacked"
}) {
  const { t, locale } = useI18n()
  const reduce = useReducedMotion()
  const [scope, animate] = useAnimate<HTMLSpanElement>()
  const [burst, setBurst] = useState(0)
  const prevLit = useRef(lit)

  useEffect(() => {
    if (lit && !prevLit.current && !reduce && scope.current) {
      void animate(scope.current, { scale: 1.15 }, { duration: 0.09, ease: "easeOut" }).then(() =>
        animate(scope.current, { scale: 1 }, { type: "spring", stiffness: 500, damping: 15 })
      )
    }
    prevLit.current = lit
  }, [lit, reduce, animate, scope])

  const icon = layout === "stacked" ? "size-6" : size === "lg" ? "size-[20px]" : "size-[18px]"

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
        setBurst((b) => b + 1)
        onToggle()
      }}
      className={cn(
        "group/light inline-flex items-center gap-1 rounded-full outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
        layout === "stacked" ? mediaActionStyles.button : "-ml-2 h-8 pr-2 hover:bg-muted/60",
        lit ? "text-glow" : layout === "stacked" ? "text-white" : "text-muted-foreground hover:text-glow",
        disabled && "cursor-not-allowed opacity-50 hover:bg-transparent hover:text-muted-foreground",
        className
      )}
    >
      <span className={cn("relative inline-flex", layout === "stacked" ? mediaActionStyles.circle : "p-1.5", layout === "stacked" && lit && "border-glow/60 bg-amber-950/90 group-hover/media-action:bg-amber-900/90")}>
        <AnimatePresence>
          {burst > 0 && lit && (
            <span key={burst} aria-hidden className="pointer-events-none absolute inset-0">
              {!reduce &&
                Array.from({ length: SPARKS }).map((_, i) => {
                  const angle = (i / SPARKS) * Math.PI * 2 - Math.PI / 2
                  const dist = i % 2 === 0 ? 24 : 18
                  return (
                    <motion.span
                      key={i}
                      className={cn("absolute top-1/2 left-1/2 -mt-[2px] -ml-[2px] rounded-full bg-glow", i % 2 ? "size-[3px]" : "size-1")}
                      initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
                      animate={{ x: Math.cos(angle) * dist, y: Math.sin(angle) * dist, opacity: 0, scale: 0.4 }}
                      transition={{ duration: 0.5, ease: "easeOut" }}
                    />
                  )
                })}
            </span>
          )}
        </AnimatePresence>
        <span ref={scope} className="relative block">
          <SparkIcon filled={lit} className={icon} />
        </span>
      </span>
      <span
        data-public-count
        className={cn(
          "relative inline-flex h-4 min-w-[1ch] overflow-hidden text-[13px] tabular",
          layout === "stacked" ? mediaActionStyles.caption : lit ? "text-glow" : "text-muted-foreground",
        )}
      >
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={count}
            initial={reduce ? { opacity: 0 } : { y: 8, opacity: 0 }}
            animate={reduce ? { opacity: 1 } : { y: 0, opacity: 1 }}
            exit={reduce ? { opacity: 0 } : { y: -8, opacity: 0 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="leading-4"
          >
            {count > 0 || layout === "stacked" ? formatCount(count, locale) : ""}
          </motion.span>
        </AnimatePresence>
      </span>
    </motion.button>
  )
  return <Hint content={disabled ? t("post.light.expired") : undefined}>{button}</Hint>
}

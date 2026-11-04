"use client"

import { useEffect, useRef, useState } from "react"
import { AnimatePresence, motion, useAnimate, useReducedMotion } from "framer-motion"
import { SparkIcon } from "@/components/icons"
import { formatCount } from "@/lib/format"
import { cn } from "@/lib/utils"
import { useI18n } from "@/lib/i18n/context"
import { Hint } from "@/components/ui/tooltip"

const SPARKS = 8

/**
 * Кнопка «Світло».
 *  • натиск: scale .9; після кліку іконка [1 → 1.15 → 1] пружиною (stiffness 500, damping 15)
 *  • радіальне світіння: scale 0 → 2.2, opacity .6 → 0 за 400 мс
 *  • 8 іскор по колу на 18–24 px, 500 мс, easeOut
 *  • лічильник: AnimatePresence popLayout, y 8 → 0 / 0 → −8, 200 мс
 *  • prefers-reduced-motion → лише прозорість
 */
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
  /** Glow-допис згас: світло вже не зарахується. */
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

  const icon = size === "lg" ? "size-[20px]" : "size-[18px]"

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
        layout === "stacked" ? "flex-col hover:opacity-80" : "-ml-2 h-8 pr-2 hover:bg-muted/60",
        lit ? "text-glow" : "text-muted-foreground hover:text-glow",
        disabled && "cursor-not-allowed opacity-50 hover:bg-transparent hover:text-muted-foreground",
        className
      )}
    >
      <span className={cn("relative inline-flex", layout === "stacked" ? "size-11 items-center justify-center rounded-full bg-black/40 backdrop-blur" : "p-1.5")}>
        {/* лише іскри на клік — без постійного кола, кільця чи світіння */}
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
          layout === "stacked" ? "font-mono text-[11px] text-white" : lit ? "text-glow" : "text-muted-foreground",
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

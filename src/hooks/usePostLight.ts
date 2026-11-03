"use client"

import { useRef, useState, useTransition } from "react"
import { toast } from "sonner"
import { toggleLight } from "@/lib/actions/posts"
import { applyLight, GLOW } from "@/lib/glow"
import { getNow } from "@/lib/format"
import { useNow } from "@/hooks/useNow"
import { useI18n } from "@/lib/i18n/context"
import type { Post } from "@/types"

export type LightState = Pick<Post, "lights" | "lit" | "mode" | "expiresAt">

/**
 * Оптимістичне «світло»: лічильник, подовження Glow, перетворення на постійний.
 * onLit викликається на кожне нове світло (для «спалаху» картки).
 *
 * Якщо Glow-допис уже згас — світло не вирушає в БД (інакше Postgres відхиляє
 * insert політикою lights і користувач бачить технічну RLS-помилку).
 */
export function usePostLight(post: Post, onLit?: (becamePermanent: boolean) => void) {
  const [state, setState] = useState<LightState>({
    lights: post.lights,
    lit: post.lit,
    mode: post.mode,
    expiresAt: post.expiresAt ?? null,
  })
  const [, startTransition] = useTransition()
  const busy = useRef(false)
  const now = useNow(30_000)
  const { t } = useI18n()

  const expired =
    state.mode === "glow" &&
    Boolean(state.expiresAt) &&
    now > 0 &&
    Date.parse(state.expiresAt as string) <= now

  const toggle = () => {
    // поки запит у дорозі — ігноруємо повторні кліки (інакше стан розходиться з БД)
    if (busy.current) return

    // Glow-допис згас: RLS не дозволить insert у lights — кажемо це людською мовою.
    if (
      state.mode === "glow" &&
      state.expiresAt &&
      Date.parse(state.expiresAt) <= getNow()
    ) {
      toast.error(t("post.light.expired"), { description: t("post.light.expiredDesc") })
      return
    }

    busy.current = true
    const prev = state
    const lit = !prev.lit
    const lights = Math.max(0, prev.lights + (lit ? 1 : -1))
    // постійність не відкочується (як у тригері)
    const glow = prev.mode === "glow" ? applyLight({ ...post, mode: "glow" }, lights) : { mode: prev.mode, expiresAt: prev.expiresAt, becamePermanent: false }
    const next: LightState = { lit, lights, mode: glow.mode, expiresAt: glow.expiresAt }
    setState(next)
    if (lit) onLit?.(glow.becamePermanent)
    if (glow.becamePermanent) {
      toast(t("post.light.permanentTitle"), {
        description: t("post.light.permanentDesc", { count: GLOW.permanentAt }),
      })
    }
    startTransition(async () => {
      const res = await toggleLight(post.id, lit)
      busy.current = false
      if (!res.ok) {
        setState(prev)
        toast.error(res.error)
      }
    })
  }

  return { ...state, expired, toggle }
}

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

export function usePostLight(post: Post, onLit?: (becamePermanent: boolean) => void, localOnly = false) {
  const [state, setState] = useState<LightState>({
    lights: post.lights,
    lit: post.lit,
    mode: post.mode,
    expiresAt: post.expiresAt ?? null,
  })
  const [pending, startTransition] = useTransition()
  const busy = useRef(false)
  const now = useNow(30_000)
  const { t } = useI18n()

  const expired =
    state.mode === "glow" &&
    Boolean(state.expiresAt) &&
    now > 0 &&
    Date.parse(state.expiresAt as string) <= now

  const toggle = () => {
    if (busy.current) return false

    if (
      state.mode === "glow" &&
      state.expiresAt &&
      Date.parse(state.expiresAt) <= getNow()
    ) {
      toast.error(t("post.light.expired"), { description: t("post.light.expiredDesc") })
      return false
    }

    busy.current = true
    const prev = state
    const lit = !prev.lit
    const lights = Math.max(0, prev.lights + (lit ? 1 : -1))
    const glow = prev.mode === "glow" ? applyLight({ ...post, mode: "glow" }, lights) : { mode: prev.mode, expiresAt: prev.expiresAt, becamePermanent: false }
    const next: LightState = { lit, lights, mode: glow.mode, expiresAt: glow.expiresAt }
    setState(next)
    if (lit) onLit?.(glow.becamePermanent)
    if (localOnly) {
      busy.current = false
      return true
    }
    startTransition(async () => {
      try {
        const res = await toggleLight(post.id, lit)
        if (!res.ok) {
          setState(prev)
          toast.error(res.error)
        } else if (glow.becamePermanent) {
          toast(t("post.light.permanentTitle"), {
            description: t("post.light.permanentDesc", { count: GLOW.permanentAt }),
          })
        }
      } catch {
        setState(prev)
        toast.error(t("action.generic"))
      } finally {
        busy.current = false
      }
    })
    return true
  }

  return { ...state, expired, pending, toggle }
}

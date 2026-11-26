"use client"

import { useEffect, useRef } from "react"
import { ArrowLeft } from "lucide-react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { backDistance, isLocalPath, readBackTrail } from "@/lib/navigation-history"

export function BackButton({ fallback = "/", className, escape = false }: { fallback?: string; className?: string; escape?: boolean }) {
  const router = useRouter()
  const ref = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!escape) return
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.defaultPrevented || event.isComposing || event.repeat) return
      const layers = document.querySelectorAll<HTMLElement>('[role="dialog"],[role="alertdialog"],[role="menu"],[role="listbox"],[data-slot="popover-content"]')
      if (Array.from(layers).some(layer => layer.dataset.state !== "closed" && layer.getClientRects().length > 0)) return
      ref.current?.click()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [escape])
  return <Button ref={ref} type="button" variant="ghost" size="sm" className={className} aria-label="Назад" onClick={() => {
    const state = window.history.state
    const distance = backDistance(readBackTrail(state?.lumynBackTrail))
    if (distance && distance < window.history.length) window.history.go(-distance)
    else if (!state?.lumynBackTrail && isLocalPath(state?.lumynPreviousPath) && !/^\/updates(?:[/?#]|$)/.test(state.lumynPreviousPath) && window.history.length > 1) router.back()
    else router.replace(fallback)
  }}><ArrowLeft aria-hidden/><span data-back-label>Назад</span></Button>
}

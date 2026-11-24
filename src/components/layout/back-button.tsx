"use client"

import { ArrowLeft } from "lucide-react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { backDistance, isLocalPath, readBackTrail } from "@/lib/navigation-history"

export function BackButton({ fallback = "/", className }: { fallback?: string; className?: string }) {
  const router = useRouter()
  return <Button type="button" variant="ghost" size="sm" className={className} aria-label="Назад" onClick={() => {
    const state = window.history.state
    const distance = backDistance(readBackTrail(state?.lumynBackTrail))
    if (distance && distance < window.history.length) window.history.go(-distance)
    else if (!state?.lumynBackTrail && isLocalPath(state?.lumynPreviousPath) && !/^\/updates(?:[/?#]|$)/.test(state.lumynPreviousPath) && window.history.length > 1) router.back()
    else router.replace(fallback)
  }}><ArrowLeft aria-hidden/><span data-back-label>Назад</span></Button>
}

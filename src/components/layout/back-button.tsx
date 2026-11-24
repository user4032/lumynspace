"use client"

import { ArrowLeft } from "lucide-react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"

export function BackButton({ fallback = "/", className }: { fallback?: string; className?: string }) {
  const router = useRouter()
  return <Button type="button" variant="ghost" size="sm" className={className} aria-label="Назад" onClick={() => {
    const previous = window.history.state?.lumynPreviousPath
    if (typeof previous === "string" && previous.startsWith("/") && !previous.startsWith("//") && window.history.length > 1) router.back()
    else router.push(fallback)
  }}><ArrowLeft aria-hidden/><span data-back-label>Назад</span></Button>
}

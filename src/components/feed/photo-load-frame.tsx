"use client"

import { useCallback, useState, type ReactNode } from "react"
import { ImageOff, LoaderCircle } from "lucide-react"
import { useT } from "@/lib/i18n/context"
import { cn } from "@/lib/utils"

export function PhotoLoadFrame({ children, className, showLabel }: { children: ReactNode; className?: string; showLabel?: boolean }) {
  const t = useT()
  const [state, setState] = useState<"loading" | "ready" | "error">("loading")
  const inspect = useCallback((node: HTMLDivElement | null) => {
    const img = node?.querySelector("img")
    if (img?.complete) setState(img.naturalWidth ? "ready" : "error")
  }, [])

  return (
    <div
      ref={inspect}
      className={cn("photo-load-frame", className)}
      data-state={state}
      onLoadCapture={event => { if (event.target instanceof HTMLImageElement) setState("ready") }}
      onErrorCapture={event => { if (event.target instanceof HTMLImageElement) setState("error") }}
    >
      {children}
      {state !== "ready" && (
        <span role="status" className="photo-load-status" title={t(state === "error" ? "post.photoLoadFailed" : "post.photoLoading")}>
          {state === "error" ? <ImageOff className="size-4" /> : <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" />}
          <span className={showLabel ? "text-xs" : "sr-only"}>{t(state === "error" ? "post.photoLoadFailed" : "post.photoLoading")}</span>
        </span>
      )}
    </div>
  )
}

"use client"

import { useState, type ReactNode } from "react"
import { EyeOff } from "lucide-react"

export function ArticleSpoiler({ children }: { children: ReactNode }) {
  const [revealed, setRevealed] = useState(false)
  return <span className="relative inline-block max-w-full rounded align-baseline">
    <span aria-hidden={!revealed} inert={!revealed || undefined} className={revealed ? "" : "invisible select-none"}>{children}</span>
    {!revealed ? <button type="button" aria-label="Показати спойлер" aria-expanded={false} onClick={() => setRevealed(true)}
      className="absolute inset-0 cursor-pointer rounded bg-foreground/15 text-muted-foreground/40 transition-colors hover:bg-brand/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      style={{ backgroundImage: "radial-gradient(currentColor 0.6px, transparent 0.6px)", backgroundSize: "4px 4px" }}
    /> : <button type="button" aria-label="Приховати спойлер" aria-expanded={true} onClick={() => setRevealed(false)} className="ml-1 inline-flex rounded p-0.5 align-middle text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"><EyeOff className="size-3" /></button>}
  </span>
}

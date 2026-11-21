"use client"

import type { ReactNode } from "react"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"

export function ContentShell({ children, rail, guest = false }: { children: ReactNode; rail: ReactNode; guest?: boolean }) {
  const pathname = usePathname()
  const wide = ["settings", "notifications", "messages"].includes(pathname.split("/")[1])
  const immersive = pathname === "/clips"
  return (
    <div data-wide={wide} className={cn("group/shell", wide
      ? "px-0 md:px-4"
      : guest ? "mx-auto max-w-[680px]" : "grid grid-cols-[minmax(0,1fr)] md:grid-cols-[minmax(0,1fr)_minmax(0,680px)_minmax(0,1fr)] lg:grid-cols-[minmax(248px,1fr)_minmax(0,680px)_minmax(248px,1fr)]")}>
      <main id="content" className={cn("min-h-[calc(100dvh-3.5rem)] min-w-0 w-full md:pb-0", immersive ? "pb-0" : "pb-[var(--mobile-nav-space)]", wide ? "mx-auto max-w-[1240px]" : "col-start-1 row-start-1 md:col-start-2")}>
        {children}
      </main>
      {rail}
    </div>
  )
}

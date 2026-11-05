"use client"

import type { ReactNode } from "react"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"

export function ContentShell({ children, rail, guest = false }: { children: ReactNode; rail: ReactNode; guest?: boolean }) {
  const pathname = usePathname()
  const wide = ["settings", "notifications", "messages"].includes(pathname.split("/")[1])
  return (
    <div data-wide={wide} className={cn("group/shell", wide
      ? "px-0 md:px-4 lg:pl-60 transition-[padding-left] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-data-[sidebar=closed]/sidebar:lg:pl-4 group-data-[sidebar-animate=false]/sidebar:transition-none motion-reduce:transition-none"
      : guest ? "mx-auto max-w-[680px]" : "grid grid-cols-[minmax(0,1fr)] md:grid-cols-[minmax(0,1fr)_minmax(0,680px)_minmax(0,1fr)] lg:grid-cols-[minmax(248px,1fr)_minmax(0,680px)_minmax(248px,1fr)]")}>
      <main id="content" className={cn("min-h-[calc(100dvh-3.5rem)] min-w-0 w-full pb-16 md:pb-0", wide ? "mx-auto max-w-[1240px]" : "col-start-1 row-start-1 md:col-start-2")}>
        {children}
      </main>
      {rail}
    </div>
  )
}

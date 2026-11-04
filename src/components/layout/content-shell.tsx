"use client"

import type { ReactNode } from "react"
import { usePathname } from "next/navigation"

export function ContentShell({ children, rail }: { children: ReactNode; rail: ReactNode }) {
  const pathname = usePathname()
  // Cached routes remain in the DOM inside hidden Activities. Only the active
  // route may decide the shell width, never a descendant's data-layout marker.
  const wide = ["settings", "notifications", "messages"].includes(pathname.split("/")[1])
  return (
    <div data-wide={wide} className="group/shell mx-auto flex max-w-[1240px] justify-center px-0 md:px-4">
      <main id="content" className="min-h-[calc(100dvh-3.5rem)] min-w-0 flex-1 pb-16 md:pb-0 lg:max-w-[680px] group-data-[wide=true]/shell:lg:max-w-none">
        {children}
      </main>
      {rail}
    </div>
  )
}

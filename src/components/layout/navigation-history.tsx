"use client"

import { useEffect, useRef } from "react"
import { usePathname } from "next/navigation"

export function NavigationHistory() {
  const pathname = usePathname()
  const previous = useRef<string | null>(null)
  useEffect(() => {
    if (previous.current && previous.current !== pathname) window.history.replaceState({ ...window.history.state, lumynPreviousPath: previous.current }, "")
    previous.current = pathname
  }, [pathname])
  return null
}

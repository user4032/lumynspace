"use client"

import { useEffect } from "react"
import { readBackTrail } from "@/lib/navigation-history"

export function NavigationHistory() {
  useEffect(() => {
    const history = window.history
    const push = history.pushState, replace = history.replaceState
    const path = () => window.location.pathname + window.location.search + window.location.hash
    const metadata = (trail: string[]) => ({ lumynBackTrail: trail, lumynPreviousPath: trail.at(-1) })
    replace.call(history, { ...history.state, ...metadata(readBackTrail(history.state?.lumynBackTrail)) }, "")
    // Record actual entries, so replaceState, filters and browser back/forward
    // cannot accidentally add phantom steps to the Back control.
    const trackedPush: History["pushState"] = function(data, unused, url) {
      const trail = [...readBackTrail(history.state?.lumynBackTrail), path()].slice(-100)
      push.call(history, { ...data, ...metadata(trail) }, unused, url)
    }
    const trackedReplace: History["replaceState"] = function(data, unused, url) {
      const entry = url == null || new URL(url, location.href).href === location.href ? history.state?.lumynFeedEntry : undefined
      replace.call(history, { ...(entry ? { lumynFeedEntry: entry } : {}), ...data, ...metadata(readBackTrail(history.state?.lumynBackTrail)) }, unused, url)
    }
    history.pushState = trackedPush
    history.replaceState = trackedReplace
    return () => {
      if (history.pushState === trackedPush) history.pushState = push
      if (history.replaceState === trackedReplace) history.replaceState = replace
    }
  }, [])
  return null
}

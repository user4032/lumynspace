"use client"

import { useSyncExternalStore } from "react"
import { calendarYear } from "@/lib/birth-year"

function subscribe(listener: () => void) {
  const timer = setInterval(listener, 60_000)
  window.addEventListener("focus", listener)
  return () => { clearInterval(timer); window.removeEventListener("focus", listener) }
}

export function useCalendarYear() {
  return useSyncExternalStore(subscribe, calendarYear, () => null)
}

"use client"

import { useEffect } from "react"

export function PwaTouchGestures() {
  useEffect(() => {
    const displayMode = window.matchMedia("(display-mode: standalone)")
    const touchInput = window.matchMedia("(any-pointer: coarse)")
    const iosHomeScreen = (navigator as Navigator & { standalone?: boolean }).standalone === true
    const installedOnTouch = () => iosHomeScreen || (displayMode.matches && touchInput.matches)
    const sync = () => document.documentElement.toggleAttribute("data-pwa-touch", installedOnTouch())
    const preventNativeZoom = (event: Event) => {
      if (installedOnTouch() && event.cancelable) event.preventDefault()
    }
    displayMode.addEventListener("change", sync)
    touchInput.addEventListener("change", sync)
    // WebKit emits these events for native two-finger scaling.
    document.addEventListener("gesturestart", preventNativeZoom, { passive: false })
    document.addEventListener("gesturechange", preventNativeZoom, { passive: false })
    sync()
    return () => {
      displayMode.removeEventListener("change", sync)
      touchInput.removeEventListener("change", sync)
      document.removeEventListener("gesturestart", preventNativeZoom)
      document.removeEventListener("gesturechange", preventNativeZoom)
      document.documentElement.removeAttribute("data-pwa-touch")
    }
  }, [])
  return null
}

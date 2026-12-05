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
    let previousY: number | null = null
    const startTouch = (event: TouchEvent) => {
      previousY = event.touches.length === 1 ? event.touches[0].clientY : null
    }
    const containScroll = (event: TouchEvent) => {
      if (!installedOnTouch() || event.touches.length !== 1 || previousY === null) return
      const y = event.touches[0].clientY
      const delta = previousY - y
      previousY = y
      if (!delta || !(event.target instanceof Element)) return
      // Let nested lists consume the gesture before checking the page boundary.
      // Photo viewers own their pan/zoom gestures.
      if (event.target.closest("[data-viewer-photo]")) return
      for (let element: Element | null = event.target; element && element !== document.documentElement; element = element.parentElement) {
        if (!/(auto|scroll)/.test(getComputedStyle(element).overflowY)) continue
        const remaining = element.scrollHeight - element.clientHeight - element.scrollTop
        if (delta < 0 ? element.scrollTop > 0 : remaining > 1) return
      }
      const root = document.scrollingElement
      if (root && (delta < 0 ? root.scrollTop > 0 : root.scrollHeight - root.clientHeight - root.scrollTop > 1)) return
      if (event.cancelable) event.preventDefault()
    }
    displayMode.addEventListener("change", sync)
    touchInput.addEventListener("change", sync)
    // WebKit emits these events for native two-finger scaling.
    document.addEventListener("gesturestart", preventNativeZoom, { passive: false })
    document.addEventListener("gesturechange", preventNativeZoom, { passive: false })
    document.addEventListener("touchstart", startTouch, { passive: true })
    document.addEventListener("touchmove", containScroll, { passive: false })
    sync()
    return () => {
      displayMode.removeEventListener("change", sync)
      touchInput.removeEventListener("change", sync)
      document.removeEventListener("gesturestart", preventNativeZoom)
      document.removeEventListener("gesturechange", preventNativeZoom)
      document.removeEventListener("touchstart", startTouch)
      document.removeEventListener("touchmove", containScroll)
      document.documentElement.removeAttribute("data-pwa-touch")
    }
  }, [])
  return null
}

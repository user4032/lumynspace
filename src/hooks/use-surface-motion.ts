"use client"

import { useEffect, type RefObject } from "react"

export function useSurfaceMotion(ref: RefObject<HTMLElement | null>, route: string, enabled = true) {
  useEffect(() => {
    const root = ref.current
    if (!root || !enabled || typeof window.matchMedia !== "function" || !root.animate || !window.IntersectionObserver) return
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)")
    if (preference.matches) return
    const animations = new Set<Animation>()
    const play = (element: HTMLElement, lift: boolean) => {
      const animation = element.animate(lift
        ? [{ opacity: .45, transform: "translateY(8px)" }, { opacity: 1, transform: "translateY(0)" }]
        : [{ opacity: .65 }, { opacity: 1 }], { id: "lumyn-surface-enter", duration: lift ? 280 : 180, easing: "cubic-bezier(.22,1,.36,1)" })
      animations.add(animation)
      animation.onfinish = () => animations.delete(animation)
    }
    play(root, false)
    const revealed = new WeakSet<Element>()
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) if (entry.isIntersecting) {
        observer.unobserve(entry.target)
        if (preference.matches) continue
        play(entry.target as HTMLElement, true)
      }
    }, { threshold: .08 })
    const selector = root.dataset.pageFamily === "settings" ? "[data-surface-reveal], [data-slot=card]" : "[data-surface-reveal]"
    const observeElement = (element: HTMLElement) => {
      if (revealed.has(element)) return
      revealed.add(element)
      observer.observe(element)
    }
    const observe = (node: Node) => {
      if (!(node instanceof HTMLElement)) return
      if (node.matches(selector)) observeElement(node)
      node.querySelectorAll<HTMLElement>(selector).forEach(observeElement)
    }
    observe(root)
    const mutations = new MutationObserver(records => records.forEach(record => record.addedNodes.forEach(observe)))
    mutations.observe(root, { childList: true, subtree: true })
    const stop = () => { observer.disconnect(); mutations.disconnect(); animations.forEach(animation => animation.cancel()); animations.clear() }
    preference.addEventListener("change", stop)
    return () => { stop(); preference.removeEventListener("change", stop) }
  }, [ref, route, enabled])
}

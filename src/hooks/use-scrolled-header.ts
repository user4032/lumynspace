"use client"

import { useEffect, useRef } from "react"

export function useScrolledHeader() {
  const header = useRef<HTMLElement>(null)
  useEffect(() => {
    const update = () => { if (header.current) header.current.dataset.scrolled = String(window.scrollY > 16) }
    update()
    window.addEventListener("scroll", update, { passive: true })
    return () => window.removeEventListener("scroll", update)
  }, [])
  return header
}

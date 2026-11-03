"use client"

import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react"
import { createPortal } from "react-dom"

const GAP = 10
const PAD = 8
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect
const subscribe = () => () => {}

/**
 * Liquid-glass тултіп для поля форми.
 * Рендериться порталом у <body>, тому position:fixed не ламається від
 * transform/overflow батьківських елементів.
 */
export function FieldTooltip({
  id,
  anchorId,
  message,
}: {
  id: string
  anchorId: string
  message?: string
}) {
  const tipRef = useRef<HTMLDivElement>(null)
  const mounted = useSyncExternalStore(subscribe, () => true, () => false)
  // тримаємо останній текст, щоб під час fade-out не було порожньої бульбашки
  const [lastMessage, setLastMessage] = useState("")
  if (message && message !== lastMessage) setLastMessage(message)

  const text = message || lastMessage
  const show = Boolean(message)

  useIsoLayoutEffect(() => {
    if (!show) return
    const tip = tipRef.current
    const input = document.getElementById(anchorId)
    if (!tip || !input) return

    const place = () => {
      const r = input.getBoundingClientRect()
      const w = tip.offsetWidth
      const h = tip.offsetHeight

      let side = "bottom"
      let top = r.bottom + GAP
      if (top + h > window.innerHeight - PAD && r.top - GAP - h > PAD) {
        side = "top"
        top = r.top - GAP - h
      }

      const left = clamp(r.left + 4, PAD, Math.max(PAD, window.innerWidth - w - PAD))
      const ax = clamp(r.left + 26 - left, 16, w - 16)

      tip.dataset.side = side
      tip.style.setProperty("--ax", `${ax}px`)
      tip.style.left = `${Math.round(left)}px`
      tip.style.top = `${Math.round(top)}px`
    }

    place()
    window.addEventListener("resize", place)
    window.addEventListener("scroll", place, true)
    return () => {
      window.removeEventListener("resize", place)
      window.removeEventListener("scroll", place, true)
    }
  }, [show, text, anchorId])

  if (!mounted) return null

  return createPortal(
    <div
      ref={tipRef}
      id={id}
      role="alert"
      aria-live="assertive"
      data-side="bottom"
      className={`email-tooltip${show ? " show" : ""}`}
    >
      <span className="arrow" />
      <svg className="ico" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <circle cx="8" cy="8" r="6.25" stroke="currentColor" strokeWidth="1.4" />
        <path d="M8 4.9v3.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        <circle cx="8" cy="10.9" r=".95" fill="currentColor" />
      </svg>
      <span className="txt">{text}</span>
    </div>,
    document.body
  )
}

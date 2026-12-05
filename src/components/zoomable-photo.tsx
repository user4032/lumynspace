"use client"

import { useRef, useState, type PointerEvent } from "react"
import { cn } from "@/lib/utils"

type Point = { x: number; y: number }
type View = Point & { scale: number }
const initialView: View = { x: 0, y: 0, scale: 1 }
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
const midpoint = (a: Point, b: Point): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })

export function ZoomablePhoto({ src, alt, className, onSwipe, onDismiss }: {
  src: string
  alt: string
  className?: string
  onSwipe?: (direction: "previous" | "next") => void
  onDismiss?: () => void
}) {
  const frame = useRef<HTMLDivElement>(null)
  const image = useRef<HTMLImageElement>(null)
  const pointers = useRef(new Map<number, Point>())
  const start = useRef<Point | null>(null)
  const pinched = useRef(false)
  const viewRef = useRef(initialView)
  const [view, setView] = useState(initialView)

  function update(next: View) {
    const node = frame.current
    const photo = image.current
    if (!node || !photo?.naturalWidth) return
    const fit = Math.min(node.clientWidth / photo.naturalWidth, node.clientHeight / photo.naturalHeight)
    const maxX = Math.max(0, (photo.naturalWidth * fit * next.scale - node.clientWidth) / 2)
    const maxY = Math.max(0, (photo.naturalHeight * fit * next.scale - node.clientHeight) / 2)
    const clamped = {
      scale: next.scale,
      x: Math.max(-maxX, Math.min(maxX, next.x)),
      y: Math.max(-maxY, Math.min(maxY, next.y)),
    }
    viewRef.current = clamped
    setView(clamped)
  }

  function down(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return
    const point = { x: event.clientX, y: event.clientY }
    if (pointers.current.size === 0) {
      start.current = event.pointerType === "touch" ? point : null
      pinched.current = viewRef.current.scale > 1
    } else {
      pinched.current = true
    }
    pointers.current.set(event.pointerId, point)
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    const active = pointers.current
    const previous = active.get(event.pointerId)
    if (!previous) return
    const point = { x: event.clientX, y: event.clientY }
    active.set(event.pointerId, point)
    const current = viewRef.current
    if (active.size === 2) {
      const other = [...active.entries()].find(([id]) => id !== event.pointerId)?.[1]
      if (!other) return
      const scale = Math.min(4, Math.max(1, current.scale * distance(point, other) / Math.max(1, distance(previous, other))))
      const ratio = scale / current.scale
      const before = midpoint(previous, other)
      const after = midpoint(point, other)
      const rect = event.currentTarget.getBoundingClientRect()
      const center = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
      update({
        scale,
        x: after.x - center.x - (before.x - center.x - current.x) * ratio,
        y: after.y - center.y - (before.y - center.y - current.y) * ratio,
      })
    } else if (active.size === 1 && current.scale > 1) {
      update({ ...current, x: current.x + point.x - previous.x, y: current.y + point.y - previous.y })
    }
  }

  function finish(event: PointerEvent<HTMLDivElement>, cancelled = false) {
    if (!pointers.current.delete(event.pointerId) || pointers.current.size) return
    const from = start.current
    start.current = null
    if (cancelled || !from || pinched.current) return
    const dx = event.clientX - from.x
    const dy = event.clientY - from.y
    if (dy > 64 && dy > Math.abs(dx) * 1.35) onDismiss?.()
    else if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.35) onSwipe?.(dx < 0 ? "next" : "previous")
  }

  return (
    <div
      ref={frame}
      className={cn("relative min-h-0 min-w-0 touch-none overflow-hidden select-none", view.scale > 1 ? "cursor-grab active:cursor-grabbing" : "cursor-zoom-in", className)}
      data-zoomed={view.scale > 1 || undefined}
      tabIndex={0}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={event => finish(event)}
      onPointerCancel={event => finish(event, true)}
      onLostPointerCapture={event => finish(event, true)}
      onDoubleClick={() => update(view.scale > 1 ? initialView : { ...initialView, scale: 2 })}
      onKeyDown={event => {
        if (!["+", "=", "-", "0"].includes(event.key)) return
        event.preventDefault()
        const scale = event.key === "0" ? 1 : Math.max(1, Math.min(4, view.scale + (event.key === "-" ? -0.5 : 0.5)))
        update({ ...view, scale })
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- supports original and signed media URLs */}
      <img
        ref={image}
        src={src}
        alt={alt}
        className="block size-full object-contain"
        style={{ transform: `translate3d(${view.x}px, ${view.y}px, 0) scale(${view.scale})` }}
        draggable={false}
        referrerPolicy="no-referrer"
      />
    </div>
  )
}

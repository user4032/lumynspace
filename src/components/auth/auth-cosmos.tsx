"use client"

import { useEffect, useRef, type ReactNode } from "react"

type Star = {
  x: number
  y: number
  size: number
  alpha: number
  phase: number
  speed: number
  depth: number
  flare: boolean
}

type Wave = { x: number; y: number; started: number }
type InputFlash = { x: number; y: number; started: number; latest: number }

/** A quiet, interactive silver star field used only on the auth screen. */
export function AuthCosmos({ children }: { children: ReactNode }) {
  const rootRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const root = rootRef.current
    const canvas = canvasRef.current
    const context = canvas?.getContext("2d", { alpha: false })
    if (!root || !canvas || !context) return
    const ctx = context

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)")
    const stars: Star[] = []
    const waves: Wave[] = []
    const pointer = { x: -1000, y: -1000, targetX: -1000, targetY: -1000 }
    let inputFlash: InputFlash | null = null
    let width = 0
    let height = 0
    let frame = 0

    const resize = () => {
      const rect = root.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      width = rect.width
      height = rect.height
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

      const count = Math.min(260, Math.max(96, Math.round((width * height) / 6200)))
      stars.length = 0
      for (let index = 0; index < count; index += 1) {
        const distant = Math.random() > 0.73
        stars.push({
          x: Math.random() * width,
          y: Math.random() * height,
          size: distant ? 0.22 + Math.random() * 0.42 : 0.48 + Math.random() * (Math.random() > 0.93 ? 1.45 : 0.72),
          alpha: distant ? 0.12 + Math.random() * 0.2 : 0.22 + Math.random() * 0.48,
          phase: Math.random() * Math.PI * 2,
          speed: 0.2 + Math.random() * 0.9,
          depth: distant ? 0.08 + Math.random() * 0.18 : 0.22 + Math.random() * 0.7,
          flare: !distant && Math.random() > 0.975,
        })
      }
      paint(performance.now(), true)
    }

    const addWave = (x: number, y: number) => {
      if (reduceMotion.matches) {
        waves.length = 0
        return
      }
      waves.push({ x, y, started: performance.now() })
      if (waves.length > 5) waves.shift()
      if (!reduceMotion.matches) start()
      else paint(performance.now(), true)
    }

    const onPointerMove = (event: PointerEvent) => {
      const rect = root.getBoundingClientRect()
      pointer.targetX = event.clientX - rect.left
      pointer.targetY = event.clientY - rect.top
      if (!reduceMotion.matches) start()
    }

    const onPointerLeave = () => {
      pointer.targetX = -1000
      pointer.targetY = -1000
    }

    const onPointerDown = (event: PointerEvent) => {
      const rect = root.getBoundingClientRect()
      addWave(event.clientX - rect.left, event.clientY - rect.top)
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Enter" && event.key !== " ") return
      const target = event.target
      if (!(target instanceof HTMLElement) || !target.closest("button, [role='button']")) return
      const rect = target.getBoundingClientRect()
      const rootRect = root.getBoundingClientRect()
      addWave(rect.left + rect.width / 2 - rootRect.left, rect.top + rect.height / 2 - rootRect.top)
    }

    const onInput = (event: Event) => {
      const now = performance.now()
      const target = event.target
      if (!(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement)) return
      const rect = target.getBoundingClientRect()
      const rootRect = root.getBoundingClientRect()
      inputFlash = {
        x: rect.left + rect.width / 2 - rootRect.left,
        y: rect.top + rect.height / 2 - rootRect.top,
        started: inputFlash && now - inputFlash.latest < 3200 ? inputFlash.started : now,
        latest: now,
      }
      if (!reduceMotion.matches) start()
      else paint(now, true)
    }

    function paint(now: number, staticFrame = false) {
      if (!width || !height) return
      ctx.fillStyle = "#000"
      ctx.fillRect(0, 0, width, height)

      if (!staticFrame) {
        pointer.x += (pointer.targetX - pointer.x) * 0.055
        pointer.y += (pointer.targetY - pointer.y) * 0.055
      }

      const reveal = inputFlash
        ? Math.min(1, (now - inputFlash.started) / 260) * Math.max(0, 1 - (now - inputFlash.latest) / 3200)
        : 0
      const nearby: { x: number; y: number; distance: number }[] = []
      for (const star of stars) {
        const twinkle = staticFrame ? 0.84 : 0.7 + Math.sin(now * 0.001 * star.speed + star.phase) * 0.3
        const px = star.x + (pointer.x - width / 2) * star.depth * 0.012
        const py = star.y + (pointer.y - height / 2) * star.depth * 0.012
        const distance = Math.hypot(px - pointer.x, py - pointer.y)
        const nearPointer = reveal * Math.max(0, 1 - distance / 175)
        if (nearPointer > 0.08) nearby.push({ x: px, y: py, distance })
        const nearInput = inputFlash
          ? reveal * Math.max(0, 1 - Math.hypot(px - inputFlash.x, py - inputFlash.y) / 250) * 0.72
          : 0
        const alpha = Math.min(1, reveal * star.alpha * (0.16 + twinkle * 0.58) + nearPointer * 0.44 + nearInput * 0.68)
        const radius = star.size * (1 + nearPointer * 0.68 + nearInput * 0.38)

        if (nearPointer > 0.025 || nearInput > 0.025 || star.flare) {
          const glow = ctx.createRadialGradient(px, py, 0, px, py, radius * (star.flare ? 11 : 5))
          glow.addColorStop(0, `rgba(235, 241, 255, ${alpha * (star.flare ? 0.46 : 0.2)})`)
          glow.addColorStop(1, "rgba(220, 230, 255, 0)")
          ctx.fillStyle = glow
          ctx.beginPath()
          ctx.arc(px, py, radius * (star.flare ? 8 : 4), 0, Math.PI * 2)
          ctx.fill()
        }

        ctx.fillStyle = `rgba(244, 247, 255, ${alpha})`
        ctx.beginPath()
        ctx.arc(px, py, radius, 0, Math.PI * 2)
        ctx.fill()

        if (star.flare) {
          ctx.strokeStyle = `rgba(230, 237, 250, ${alpha * 0.45})`
          ctx.lineWidth = 0.55
          const flareLength = radius * (5 + Math.sin(now * 0.0007 + star.phase) * 1.2)
          ctx.beginPath()
          ctx.moveTo(px - flareLength, py)
          ctx.lineTo(px + flareLength, py)
          ctx.moveTo(px, py - flareLength)
          ctx.lineTo(px, py + flareLength)
          ctx.moveTo(px - flareLength * 0.42, py - flareLength * 0.42)
          ctx.lineTo(px + flareLength * 0.42, py + flareLength * 0.42)
          ctx.moveTo(px - flareLength * 0.42, py + flareLength * 0.42)
          ctx.lineTo(px + flareLength * 0.42, py - flareLength * 0.42)
          ctx.stroke()
        }
      }

      // A few fine links gather around the pointer like a tiny living constellation.
      if (nearby.length) {
        nearby.sort((a, b) => a.distance - b.distance)
        const links = nearby.slice(0, 7)
        for (const star of links) {
          const strength = (1 - star.distance / 175) * 0.17
          ctx.beginPath()
          ctx.moveTo(pointer.x, pointer.y)
          ctx.lineTo(star.x, star.y)
          ctx.strokeStyle = `rgba(219, 230, 248, ${strength})`
          ctx.lineWidth = 0.7
          ctx.stroke()
        }
        for (let index = 0; index < links.length - 1; index += 1) {
          const first = links[index]
          const second = links[index + 1]
          if (Math.hypot(first.x - second.x, first.y - second.y) > 110) continue
          ctx.beginPath()
          ctx.moveTo(first.x, first.y)
          ctx.lineTo(second.x, second.y)
          ctx.strokeStyle = "rgba(219, 230, 248, 0.12)"
          ctx.lineWidth = 0.55
          ctx.stroke()
        }
      }

      const activeWaves: Wave[] = []
      for (const wave of waves) {
        const progress = (now - wave.started) / 1050
        if (progress >= 1) continue
        activeWaves.push(wave)
        const eased = 1 - Math.pow(1 - progress, 3)
        const radius = 18 + eased * Math.max(width, height) * 0.46
        const fade = (1 - progress) * 0.42
        const pulse = Math.max(0, 1 - progress / 0.18)
        if (pulse > 0) {
          const bloom = ctx.createRadialGradient(wave.x, wave.y, 0, wave.x, wave.y, 72 * (1 - pulse * 0.35))
          bloom.addColorStop(0, `rgba(245, 248, 255, ${pulse * 0.16})`)
          bloom.addColorStop(1, "rgba(225, 234, 250, 0)")
          ctx.fillStyle = bloom
          ctx.beginPath()
          ctx.arc(wave.x, wave.y, 72, 0, Math.PI * 2)
          ctx.fill()
        }
        for (let ring = 0; ring < 3; ring += 1) {
          ctx.beginPath()
          ctx.arc(wave.x, wave.y, radius - ring * 10, 0, Math.PI * 2)
          ctx.strokeStyle = `rgba(226, 234, 249, ${fade * (ring === 0 ? 1 : ring === 1 ? 0.46 : 0.22)})`
          ctx.lineWidth = ring === 0 ? 1.35 : 0.7
          ctx.stroke()
        }
      }
      waves.splice(0, waves.length, ...activeWaves)

      const inputActive = inputFlash !== null && now - inputFlash.latest < 3200
      if (!staticFrame && !reduceMotion.matches && (waves.length > 0 || inputActive)) {
        frame = window.requestAnimationFrame((time) => paint(time))
      } else {
        frame = 0
      }
    }

    function start() {
      if (frame) return
      frame = window.requestAnimationFrame((time) => paint(time))
    }

    const onMotionChange = () => {
      if (reduceMotion.matches) paint(performance.now(), true)
      else start()
    }

    const observer = new ResizeObserver(resize)
    observer.observe(root)
    root.addEventListener("pointermove", onPointerMove, { passive: true })
    root.addEventListener("pointerleave", onPointerLeave, { passive: true })
    root.addEventListener("pointerdown", onPointerDown, { passive: true })
    root.addEventListener("keydown", onKeyDown)
    root.addEventListener("input", onInput)
    reduceMotion.addEventListener("change", onMotionChange)
    resize()
    if (!reduceMotion.matches) start()

    return () => {
      window.cancelAnimationFrame(frame)
      observer.disconnect()
      root.removeEventListener("pointermove", onPointerMove)
      root.removeEventListener("pointerleave", onPointerLeave)
      root.removeEventListener("pointerdown", onPointerDown)
      root.removeEventListener("keydown", onKeyDown)
      root.removeEventListener("input", onInput)
      reduceMotion.removeEventListener("change", onMotionChange)
    }
  }, [])

  return (
    <div ref={rootRef} className="relative isolate min-h-dvh overflow-hidden bg-black text-zinc-100 dark">
      <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none absolute inset-0 z-0" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 bg-[radial-gradient(ellipse_at_center,transparent_28%,rgba(0,0,0,0.36)_100%)]" />
      <div className="relative z-10 flex min-h-dvh flex-col">{children}</div>
    </div>
  )
}

"use client"

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "./dialog"
import { Button } from "./button"
import { Input } from "./input"
import { hexToHsv, hsvToHex, normalizeHex, type HsvColor } from "@/lib/color-picker"

export function ColorControls({ color, onChange, onValidationChange }: { color: HsvColor; onChange: (color: HsvColor) => void; onValidationChange: (valid: boolean) => void }) {
  const [hexEdit, setHexEdit] = useState<string | null>(null), [error, setError] = useState("")
  const id = useId(), hex = hsvToHex(color)
  const latest = useRef({ color, onChange }), frame = useRef<number | null>(null), pending = useRef<HsvColor | null>(null)
  const drag = useRef<{ pointer: number; rect: DOMRect } | null>(null)
  useLayoutEffect(() => { latest.current = { color, onChange } })
  useEffect(() => () => { if (frame.current !== null) cancelAnimationFrame(frame.current) }, [])
  function flush() {
    if (frame.current !== null) { cancelAnimationFrame(frame.current); frame.current = null }
    if (pending.current) { const next = pending.current; pending.current = null; latest.current.onChange(next) }
  }
  function move(clientX: number, clientY: number) {
    const rect = drag.current?.rect
    if (!rect?.width || !rect.height) return
    pending.current = { h: latest.current.color.h, s: Math.max(0, Math.min(1, (clientX - rect.left) / rect.width)), v: 1 - Math.max(0, Math.min(1, (clientY - rect.top) / rect.height)) }
    if (frame.current === null) frame.current = requestAnimationFrame(flush)
  }
  function edit(next: HsvColor) { setHexEdit(null); setError(""); onValidationChange(true); onChange(next) }
  return <div className="space-y-3">
    <div role="slider" aria-label="Поле кольору" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(color.s * 100)} aria-valuetext={`Насиченість ${Math.round(color.s * 100)}%, яскравість ${Math.round(color.v * 100)}%`} aria-describedby={id} tabIndex={0} className="lumyn-color-field" style={{ backgroundColor: hsvToHex({ h: color.h, s: 1, v: 1 }) }}
      onPointerDown={event => {
        if (drag.current || event.button !== 0) return
        event.preventDefault(); event.currentTarget.focus({ preventScroll: true }); setHexEdit(null); setError(""); onValidationChange(true)
        drag.current = { pointer: event.pointerId, rect: event.currentTarget.getBoundingClientRect() }
        event.currentTarget.setPointerCapture(event.pointerId); move(event.clientX, event.clientY)
      }}
      onPointerMove={event => { if (drag.current?.pointer === event.pointerId) move(event.clientX, event.clientY) }}
      onPointerUp={event => { if (drag.current?.pointer === event.pointerId) { move(event.clientX, event.clientY); flush(); drag.current = null; event.currentTarget.releasePointerCapture(event.pointerId) } }}
      onPointerCancel={() => { flush(); drag.current = null }} onLostPointerCapture={() => { flush(); drag.current = null }}
      onKeyDown={event => {
        const step = event.shiftKey ? .1 : .01
        if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) return
        event.preventDefault()
        edit({ ...color, s: event.key === "Home" ? 0 : event.key === "End" ? 1 : Math.max(0, Math.min(1, color.s + (event.key === "ArrowRight" ? step : event.key === "ArrowLeft" ? -step : 0))), v: Math.max(0, Math.min(1, color.v + (event.key === "ArrowUp" ? step : event.key === "ArrowDown" ? -step : 0))) })
      }}>
      <span className="lumyn-color-thumb" style={{ left: `${color.s * 100}%`, top: `${(1 - color.v) * 100}%`, backgroundColor: hex }} />
    </div>
    <p id={id} className="sr-only">Ліворуч і праворуч — насиченість. Вгору і вниз — яскравість. Shift змінює колір більшим кроком.</p>
    <label className="block"><span className="sr-only">Відтінок</span><input type="range" aria-label="Відтінок" min={0} max={360} step={1} value={color.h} onChange={event => edit({ ...color, h: Number(event.target.value) })} className="lumyn-color-hue" /></label>
    <div className="flex items-center gap-3"><span aria-hidden className="size-10 shrink-0 rounded-lg border border-foreground/10" style={{ backgroundColor: hex }} /><label className="flex min-w-0 flex-1 items-center gap-3 text-xs text-muted-foreground">HEX<Input aria-label="HEX колір" value={hexEdit ?? hex.toUpperCase()} maxLength={7} spellCheck={false} autoComplete="off" className="min-w-0 font-mono uppercase" onChange={event => {
      const text = event.target.value, value = normalizeHex(text)
      setHexEdit(text); setError(""); onValidationChange(!!value)
      if (value) onChange(hexToHsv(value))
    }} onBlur={event => { if (hexEdit !== null) { const value = normalizeHex(event.currentTarget.value); if (value) { onChange(hexToHsv(value)); onValidationChange(true); setHexEdit(null) } else setError("Введіть шість HEX-символів, наприклад #8B5CF6") } }} onKeyDown={event => { if (event.key === "Enter") { event.preventDefault(); event.currentTarget.blur() } if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); setHexEdit(null); setError(""); onValidationChange(true) } }} /></label></div>
    {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
  </div>
}

export function ColorPickerDialog({ initialColor, title, onApply, onClose }: { initialColor: string; title: string; onApply: (color: string) => void; onClose: () => void }) {
  const [color, setColor] = useState(() => hexToHsv(initialColor)), [valid, setValid] = useState(true)
  return <Dialog open onOpenChange={open => { if (!open) onClose() }}><DialogContent className="sm:max-w-sm"><DialogHeader><DialogTitle>{title}</DialogTitle><DialogDescription>Виберіть колір на полі або введіть HEX-код.</DialogDescription></DialogHeader><ColorControls color={color} onChange={setColor} onValidationChange={setValid} /><DialogFooter><Button type="button" variant="ghost" onClick={onClose}>Скасувати</Button><Button type="button" disabled={!valid} onClick={() => { onApply(hsvToHex(color)); onClose() }}>Застосувати</Button></DialogFooter></DialogContent></Dialog>
}

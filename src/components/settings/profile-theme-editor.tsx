"use client"

import { useState } from "react"
import { ArrowLeftRight, ArrowUp } from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { ColorControls } from "@/components/ui/color-picker"
import { UserAvatar } from "@/components/user-avatar"
import { useMe } from "@/lib/viewer-store"
import { accentVars } from "@/lib/accent"
import { hexToHsv, hsvToHex, type HsvColor } from "@/lib/color-picker"
import { DEFAULT_PROFILE_ANGLE, PROFILE_THEMES, profileThemeVars, type ProfileTheme } from "@/lib/profile-theme"

export type ThemeColorTarget = "primary" | "secondary" | "accent"
const targets = [["primary", "Основний"], ["secondary", "Другий"], ["accent", "Акцент"]] as const
export function ProfileThemeEditor({ value, accent, initialTarget = "primary", onApply, onClose }: { value: ProfileTheme | null; accent: string; initialTarget?: ThemeColorTarget; onApply: (value: ProfileTheme, accent: string) => void; onClose: () => void }) {
  const me = useMe()
  const [colors, setColors] = useState<Record<ThemeColorTarget, HsvColor>>(() => ({ primary: hexToHsv(value?.primary ?? PROFILE_THEMES[0].primary), secondary: hexToHsv(value?.secondary ?? PROFILE_THEMES[0].secondary), accent: hexToHsv(accent) }))
  const [target, setTarget] = useState<ThemeColorTarget>(initialTarget), [valid, setValid] = useState(true)
  const [angle, setAngle] = useState(value?.angle ?? DEFAULT_PROFILE_ANGLE)
  const theme = { primary: hsvToHex(colors.primary), secondary: hsvToHex(colors.secondary), angle }, ink = hsvToHex(colors.accent)
  return <Dialog open onOpenChange={open => { if (!open) onClose() }}><DialogContent className="flex max-h-[90dvh] flex-col gap-3 overflow-y-auto rounded-2xl sm:max-w-md">
    <DialogHeader><DialogTitle>Власна палітра</DialogTitle><DialogDescription>Підберіть фон і акцент. Збережемо їх після застосування.</DialogDescription></DialogHeader>
    <div data-color-preview className="rounded-xl p-4" style={{ ...accentVars(ink), ...profileThemeVars(theme) }}><div className="flex items-center gap-3"><UserAvatar user={me} size="lg" accentColor={ink} /><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{me.name}</p><p className="truncate text-xs text-muted-foreground">@{me.username}</p></div><span className="rounded-lg px-3 py-2 text-xs font-medium" style={{ backgroundColor: ink, color: "var(--accent-user-fg)" }}>Читати</span></div></div>
    <div className="flex items-center gap-2" role="group" aria-label="Колір палітри">{targets.map(([key, label]) => <button key={key} type="button" aria-pressed={target === key} onClick={() => { setTarget(key); setValid(true) }} className={`flex min-w-0 flex-1 items-center gap-2 rounded-lg border px-2 py-2.5 text-xs outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring ${target === key ? "border-foreground/40 bg-muted" : "border-transparent text-muted-foreground hover:bg-muted/50"}`}><span aria-hidden className="size-4 shrink-0 rounded-full border border-white/15" style={{ backgroundColor: hsvToHex(colors[key]) }} />{label}</button>)}</div>
    <ColorControls key={target} color={colors[target]} onChange={color => setColors(previous => ({ ...previous, [target]: color }))} onValidationChange={setValid} />
    <div className="space-y-3 rounded-xl bg-muted/40 p-3">
      <div className="flex items-center justify-between gap-3"><label htmlFor="profile-gradient-angle" className="text-xs font-medium">Напрямок градієнта</label><output htmlFor="profile-gradient-angle" className="flex items-center gap-2 font-mono text-xs text-muted-foreground"><ArrowUp aria-hidden className="size-3.5" style={{ transform: `rotate(${angle}deg)` }} />{angle}°</output></div>
      <input id="profile-gradient-angle" aria-label="Напрямок градієнта" type="range" min={0} max={360} step={1} value={angle} onChange={event => setAngle(Number(event.target.value))} className="lumyn-angle-range" />
      <div className="flex gap-1" role="group" aria-label="Готові напрямки">{[[0,"Вгору"],[90,"Праворуч"],[180,"Вниз"],[270,"Ліворуч"]].map(([degrees,label]) => <button key={degrees} type="button" aria-label={String(label)} aria-pressed={angle === degrees} onClick={() => setAngle(Number(degrees))} className="flex h-8 flex-1 items-center justify-center gap-1 rounded-md text-xs text-muted-foreground transition-colors hover:bg-muted aria-pressed:bg-muted aria-pressed:text-foreground"><ArrowUp aria-hidden className="size-3" style={{ transform: `rotate(${degrees}deg)` }} />{degrees}°</button>)}</div>
    </div>
    <Button type="button" variant="ghost" size="sm" className="self-start" disabled={!valid} onClick={() => setColors(previous => ({ ...previous, primary: previous.secondary, secondary: previous.primary }))}><ArrowLeftRight className="size-4" />Поміняти кольори фону</Button>
    <DialogFooter><Button type="button" variant="ghost" onClick={onClose}>Скасувати</Button><Button type="button" disabled={!valid} onClick={() => { onApply(theme, ink); onClose() }}>Застосувати палітру</Button></DialogFooter>
  </DialogContent></Dialog>
}

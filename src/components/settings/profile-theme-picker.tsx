"use client"

import { useEffect, useState } from "react"
import { Check } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { PROFILE_THEMES, type ProfileTheme } from "@/lib/profile-theme"

function ColorField({ label, value, disabled, onChange }: { label: string; value: string; disabled: boolean; onChange: (value: string) => void }) {
  const [error, setError] = useState("")
  useEffect(() => { queueMicrotask(() => setError("")) }, [value])
  return <div className="min-w-0 space-y-2"><label className="block text-xs text-muted-foreground">{label}<span className="mt-2 flex items-center gap-2"><input type="color" aria-label={label} value={value} disabled={disabled} onChange={event => { setError(""); onChange(event.target.value.toLowerCase()) }} className="size-10 shrink-0 cursor-pointer rounded-lg border bg-transparent p-1 disabled:cursor-default disabled:opacity-40" /><Input key={value} aria-label={`${label} HEX`} defaultValue={value} disabled={disabled} maxLength={7} spellCheck={false} className="min-w-0 font-mono text-sm" onChange={() => setError("")} onKeyDown={event => { if (event.key === "Enter") { event.preventDefault(); event.currentTarget.blur() } }} onBlur={event => { const color = event.target.value.trim().toLowerCase(); if (/^#[a-f0-9]{6}$/.test(color)) { setError(""); onChange(color) } else setError("Формат кольору: #rrggbb") }} /></span></label>{error && <p role="alert" className="text-xs text-destructive">{error}</p>}</div>
}
export function ProfileThemePicker({ value, onChange, disabled = false }: { value: ProfileTheme | null; onChange: (value: ProfileTheme | null, accent?: string) => void; disabled?: boolean }) {
  const colors = value ?? PROFILE_THEMES[0]
  return <fieldset disabled={disabled} className="min-w-0 space-y-4" aria-label="Палітра профілю">
    <div className="flex items-start justify-between gap-4"><div><h3 className="text-sm font-medium">Палітра профілю</h3><p className="mt-1 max-w-sm text-xs leading-5 text-muted-foreground">Ваші кольори фону на сторінці профілю та в його картках. Звичайна тема додатка налаштовується окремо.</p></div><Switch aria-label="Власна палітра профілю" checked={!!value} onCheckedChange={enabled => onChange(enabled ? { primary: colors.primary, secondary: colors.secondary } : null)} /></div>
    <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">{PROFILE_THEMES.map(theme => {
      const active = value?.primary === theme.primary && value.secondary === theme.secondary
      return <button key={theme.name} type="button" aria-label={`Палітра ${theme.name}`} aria-pressed={active} onClick={() => onChange({ primary: theme.primary, secondary: theme.secondary }, theme.accent)} className="min-w-0 space-y-2 rounded-lg text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"><span className="relative grid h-11 place-items-center rounded-lg border border-white/10" style={{ background: `linear-gradient(135deg, ${theme.primary}, ${theme.secondary})` }}>{active && <Check className="size-4 text-white" />}</span><span className="block truncate text-xs text-muted-foreground">{theme.name}</span></button>
    })}</div>
    <div className="grid grid-cols-2 gap-3"><ColorField label="Основний колір" value={colors.primary} disabled={!value} onChange={primary => onChange({ primary, secondary: colors.secondary })} /><ColorField label="Другий колір" value={colors.secondary} disabled={!value} onChange={secondary => onChange({ primary: colors.primary, secondary })} /></div>
    <p className="text-xs leading-5 text-muted-foreground">Палітра плавно переходить у темний фон, щоб текст залишався читабельним. Вимкніть перемикач, щоб повернути стандартний вигляд.</p>
  </fieldset>
}

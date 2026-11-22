"use client"

import { useState } from "react"
import { Check, Palette, Pencil } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { PROFILE_THEMES, type ProfileTheme } from "@/lib/profile-theme"
import { ProfileThemeEditor, type ThemeColorTarget } from "./profile-theme-editor"

export function ProfileThemePicker({ value, accent, onChange, disabled = false }: { value: ProfileTheme | null; accent: string; onChange: (value: ProfileTheme | null, accent?: string) => void; disabled?: boolean }) {
  const colors = value ?? PROFILE_THEMES[0]
  const [editor, setEditor] = useState<ThemeColorTarget | null>(null)
  return <><fieldset disabled={disabled} className="min-w-0 space-y-4" aria-label="Палітра профілю">
    <div className="flex items-start justify-between gap-4"><div><h3 className="text-sm font-medium">Палітра профілю</h3><p className="mt-1 max-w-sm text-xs leading-5 text-muted-foreground">Ваші кольори фону на сторінці профілю та в його картках. Звичайна тема додатка налаштовується окремо.</p></div><Switch aria-label="Власна палітра профілю" checked={!!value} onCheckedChange={enabled => onChange(enabled ? { primary: colors.primary, secondary: colors.secondary, ...(value?.angle !== undefined ? { angle: value.angle } : {}) } : null)} /></div>
    <Button type="button" variant="outline" className="h-12 w-full justify-start gap-3 rounded-xl" onClick={() => setEditor("primary")}><Palette className="size-4" />Створити власну палітру<Pencil className="ml-auto size-3.5 text-muted-foreground" /></Button>
    <div className="grid grid-cols-3 gap-2">{PROFILE_THEMES.map(theme => {
      const active = value?.primary === theme.primary && value.secondary === theme.secondary
      return <button key={theme.name} type="button" aria-label={`Палітра ${theme.name}`} aria-pressed={active} onClick={() => onChange({ primary: theme.primary, secondary: theme.secondary, ...(value?.angle !== undefined ? { angle: value.angle } : {}) }, theme.accent)} className={`flex min-w-0 items-center gap-2 rounded-lg px-2 py-2.5 text-left text-xs outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring ${active ? "bg-muted" : "text-muted-foreground"}`}><span className="grid size-5 shrink-0 place-items-center rounded-full border border-white/10" style={{ background: `linear-gradient(${value?.angle ?? 160}deg, ${theme.primary}, ${theme.secondary})` }}>{active && <Check className="size-3 text-white" />}</span><span className="truncate">{theme.name}</span></button>
    })}</div>
    <div className="grid grid-cols-2 gap-3">{([["primary", "Основний колір"], ["secondary", "Другий колір"]] as const).map(([key, label]) => <button key={key} type="button" disabled={!value} onClick={() => setEditor(key)} className="flex min-w-0 items-center gap-3 rounded-lg border p-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40"><span className="size-8 shrink-0 rounded-lg border border-white/10" style={{ backgroundColor: colors[key] }} /><span className="min-w-0"><span className="block truncate text-xs text-muted-foreground">{label}</span><span className="mt-1 block font-mono text-xs uppercase">{colors[key]}</span></span></button>)}</div>
    <p className="text-xs leading-5 text-muted-foreground">Палітра плавно переходить у темний фон, щоб текст залишався читабельним. Вимкніть перемикач, щоб повернути стандартний вигляд.</p>
  </fieldset>{editor && !disabled && <ProfileThemeEditor value={value} accent={accent} initialTarget={editor} onClose={() => setEditor(null)} onApply={onChange} />}</>
}

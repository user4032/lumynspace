import type { CSSProperties } from "react"

export type ProfileTheme = { primary: string; secondary: string; angle?: number }
export const DEFAULT_PROFILE_ANGLE = 160
export const PROFILE_THEMES = [
  { name: "Індиго", primary: "#4030d8", secondary: "#151024", accent: "#a89aff" },
  { name: "Океан", primary: "#087db0", secondary: "#071e34", accent: "#6ed5f5" },
  { name: "Вишня", primary: "#b32362", secondary: "#2f1021", accent: "#ff8fb5" },
  { name: "Хвоя", primary: "#16896c", secondary: "#0c251c", accent: "#73dcb2" },
  { name: "Бурштин", primary: "#b76825", secondary: "#281c13", accent: "#ffc178" },
  { name: "Графіт", primary: "#606574", secondary: "#17191f", accent: "#d4d8e2" },
] as const
export function readProfileTheme(raw: unknown): ProfileTheme | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null
  const theme = raw as Record<string, unknown>
  if (typeof theme.primary !== "string" || !/^#[a-f0-9]{6}$/i.test(theme.primary) || typeof theme.secondary !== "string" || !/^#[a-f0-9]{6}$/i.test(theme.secondary)) return null
  if (theme.angle !== undefined && (typeof theme.angle !== "number" || !Number.isFinite(theme.angle) || theme.angle < 0 || theme.angle > 360)) return null
  return { primary: theme.primary.toLowerCase(), secondary: theme.secondary.toLowerCase(), ...(theme.angle !== undefined ? { angle: Math.round(theme.angle as number) } : {}) }
}
export function profileThemeFromWidgets(raw: unknown): ProfileTheme | null {
  return raw && typeof raw === "object" && !Array.isArray(raw) ? readProfileTheme((raw as Record<string, unknown>).profile_theme) : null
}
export function profileThemeVars(raw: unknown): CSSProperties {
  const theme = readProfileTheme(raw)
  if (!theme) return {}
  return {
    ...profileThemeAmbientVars(theme),
    background: `linear-gradient(${theme.angle ?? DEFAULT_PROFILE_ANGLE}deg, color-mix(in srgb, ${theme.primary} 28%, #050505), color-mix(in srgb, ${theme.secondary} 24%, #050505) 64%, #050505)`,
    color: "#f5f5f5", colorScheme: "dark",
    "--background": "#080809", "--foreground": "#f5f5f5", "--card": "#141416", "--card-foreground": "#f5f5f5",
    "--muted": "#ffffff0f", "--muted-foreground": "#c1c1cc", "--border": "#ffffff1a", "--input": "#ffffff26",
    "--secondary": "#ffffff14", "--secondary-foreground": "#f5f5f5",
  } as CSSProperties
}
export function profileThemeAmbientVars(raw: unknown): CSSProperties {
  const theme = readProfileTheme(raw)
  if (!theme) return {}
  return {
    "--profile-primary": theme.primary,
    "--profile-secondary": theme.secondary,
    "--profile-angle": `${theme.angle ?? DEFAULT_PROFILE_ANGLE}deg`,
    "--profile-gradient": `linear-gradient(${theme.angle ?? DEFAULT_PROFILE_ANGLE}deg, ${theme.primary}, ${theme.secondary})`,
  } as CSSProperties
}

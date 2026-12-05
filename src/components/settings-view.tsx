"use client"

import { CalmSettings } from "@/components/calm-controls"
import { DesktopNavigationSettings } from "@/components/settings/desktop-navigation-settings"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Hint } from "@/components/ui/tooltip"

import { useCallback, useEffect, useRef, useState } from "react"
import { useTheme } from "next-themes"
import { motion } from "framer-motion"
import { toast } from "sonner"
import { Check, Music2, Pipette, Quote, Timer } from "lucide-react"
import type { BannerStyle } from "@/types"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { FormattedTextarea } from "@/components/post-text-editor"
import { Label } from "@/components/ui/label"
import { UserAvatar } from "@/components/user-avatar"
import { useMounted, useThemeTransition } from "@/components/theme-toggle"
import { BannerArt, ProfileBanner } from "@/components/profile/profile-banner"
import {
  STATUS_ICON_KEYS,
  STATUS_LABEL_KEYS,
  StatusIcon,
  isStatusIconKey,
} from "@/components/status-icon"
import { Segmented } from "@/components/settings/settings-nav"
import { ProfileTrackEditor } from "@/components/settings/profile-track-editor"
import { ProfilePhotos } from "@/components/settings/profile-photos"
import { ProfileThemePicker } from "@/components/settings/profile-theme-picker"
import { profileThemeVars } from "@/lib/profile-theme"
import { DeleteAccountButton } from "@/components/settings/delete-account"
import { LanguageSwitcher } from "@/components/language-switcher"
import { currentUser, followingIds, users } from "@/lib/mock-data"
import { ACCENTS, accentVars } from "@/lib/accent"
import { ColorPickerDialog } from "@/components/ui/color-picker"
import { remainingMs } from "@/lib/glow"
import { useNow } from "@/hooks/useNow"
import { useMe, useViewer, viewerActions } from "@/lib/viewer-store"
import { updateProfile } from "@/lib/actions/viewer"
import { isMockMode } from "@/lib/env"
import { cn } from "@/lib/utils"
import { useI18n } from "@/lib/i18n/context"
import type { MessageKey } from "@/lib/i18n/messages"


const BANNERS: { value: BannerStyle; labelKey: MessageKey }[] = [
  { value: "aurora", labelKey: "settings.banner.aurora" },
  { value: "mesh", labelKey: "settings.banner.mesh" },
  { value: "grid", labelKey: "settings.banner.grid" },
  { value: "solid", labelKey: "settings.banner.solid" },
  { value: "image", labelKey: "settings.banner.image" },
]

const EXPIRY = [
  { value: "1h", labelKey: "settings.expiry.1h", ms: 3_600_000 },
  { value: "4h", labelKey: "settings.expiry.4h", ms: 4 * 3_600_000 },
  { value: "24h", labelKey: "settings.expiry.24h", ms: 24 * 3_600_000 },
  { value: "7d", labelKey: "settings.expiry.7d", ms: 7 * 24 * 3_600_000 },
  { value: "never", labelKey: "settings.expiry.never", ms: 0 },
] as const
type ExpiryKey = (typeof EXPIRY)[number]["value"]

function ThemePreview({ mode }: { mode: "light" | "dark" | "system" }) {
  const pane = (dark: boolean) => (
    <div className={cn("flex h-full flex-1 flex-col gap-1.5 p-2.5", dark ? "bg-black" : "bg-white")}>
      <div className={cn("h-1.5 w-8 rounded-full", dark ? "bg-neutral-700" : "bg-neutral-300")} />
      <div className={cn("h-1.5 w-12 rounded-full", dark ? "bg-neutral-800" : "bg-neutral-200")} />
      <div className={cn("mt-auto h-4 rounded-sm border", dark ? "border-neutral-800 bg-neutral-900" : "border-neutral-200 bg-neutral-50")} />
    </div>
  )
  return (
    <div className="flex h-20 overflow-hidden rounded-md border">
      {mode === "system" ? (<>{pane(false)}{pane(true)}</>) : pane(mode === "dark")}
    </div>
  )
}

function useDebouncedSave(owner: string) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pending = useRef<{ owner: string; patch: Parameters<typeof updateProfile>[0] } | null>(null)
  const running = useRef(false)
  const active = useRef(true)
  const flush = useCallback(async () => {
    if (running.current) return
    running.current = true
    try {
      while (pending.current) {
        const batch = pending.current
        pending.current = null
        const res = await updateProfile(batch.patch, batch.owner)
        if (!res.ok && active.current) toast.error(res.error)
      }
    } catch { if (active.current) toast.error("Не вдалося зберегти оформлення. Повторіть зміну") }
    finally { running.current = false }
  }, [])
  useEffect(() => {
    active.current = true
    return () => { active.current = false; if (timer.current) clearTimeout(timer.current); void flush() }
  }, [flush])
  return (patch: Parameters<typeof updateProfile>[0]) => {
    pending.current = { owner, patch: { ...(pending.current?.owner === owner ? pending.current.patch : {}), ...patch } }
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => void flush(), 500)
  }
}

function StylePreview() {
  const me = useMe()
  const now = useNow()
  const { t } = useI18n()
  const ms = remainingMs(me.statusExpiresAt, now)
  const statusLeft =
    ms === Infinity || !me.statusExpiresAt
      ? ""
      : ms <= 0
        ? t("glow.expired")
        : Math.round(ms / 60_000) < 60
          ? t("glow.remainingMinutes", { m: Math.round(ms / 60_000) })
          : t("glow.remainingHours", { h: Math.floor(ms / 3_600_000) })
  return (
    <div data-style-preview data-profile-theme={!!me.profileTheme || undefined} style={{ ...accentVars(me.accentColor), ...profileThemeVars(me.profileTheme) }} className="overflow-hidden rounded-xl border bg-background">
      <ProfileBanner style={me.bannerStyle ?? "aurora"} coverUrl={isMockMode ? currentUser.coverUrl : me.coverUrl} themed={!!me.profileTheme} />
      <div className="px-4 pb-4">
        <div className="flex items-end justify-between">
          <span className="relative -mt-8">
            <span aria-hidden className="absolute -inset-1 rounded-full opacity-70 blur-md" style={{ background: "var(--accent-user)" }} />
            <UserAvatar user={me} size="xl" className="relative size-16 rounded-full ring-4 ring-background" />
          </span>
          <motion.span layout className="rounded-full px-3 py-1 text-xs font-medium" style={{ background: "var(--accent-user)", color: "var(--accent-user-fg)" }}>
            {t("settings.style.readButton")}
          </motion.span>
        </div>
        <p className="mt-2 text-sm font-semibold">{me.name}</p>
        <p className="text-xs text-muted-foreground">@{me.username}</p>
        {me.status && (
          <p className="mt-2 inline-flex max-w-full items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs" style={{ borderColor: "color-mix(in oklab, var(--accent-user) 35%, var(--border))" }}>
            {isStatusIconKey(me.statusIcon) ? <StatusIcon icon={me.statusIcon} className="size-3 text-current" /> : <Quote className="size-3 shrink-0 text-current" />}
            <span className="truncate">{me.status}</span>
            {me.statusExpiresAt && <span className="shrink-0 font-mono text-[10px] text-muted-foreground">{statusLeft}</span>}
          </p>
        )}
      </div>
    </div>
  )
}

export function SettingsView() {
  const { theme } = useTheme()
  const switchTheme = useThemeTransition()
  const mounted = useMounted()
  const { t } = useI18n()
  const [lastfmHintBefore, lastfmHintAfter = ""] = t("settings.style.lastfmHint").split("Last.fm")
  const { profile, people = [] } = useViewer()
  const me = useMe()
  const now = useNow()
  const saveLater = useDebouncedSave(me.id)
  const [name, setName] = useState(profile.name)
  const [bio, setBio] = useState(profile.bio)
  const [location, setLocation] = useState(profile.location ?? me.location ?? "")
  const [website, setWebsite] = useState(profile.website ?? me.website ?? "")
  const [status, setStatus] = useState(profile.status)
  const [iconsOpen, setIconsOpen] = useState(false)
  const [statusIcon, setStatusIcon] = useState<string | null>(profile.statusIcon ?? null)
  const [expiry, setExpiry] = useState<ExpiryKey>(profile.statusExpiresAt ? "4h" : "never")
  const [lastfm, setLastfm] = useState(profile.lastfmUsername ?? "")
  const [customAccent, setCustomAccent] = useState(false)
  const [profileSaveState, setProfileSaveState] = useState<"idle" | "saving" | "saved">("idle")
  const savedTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => () => { if (savedTimer.current) clearTimeout(savedTimer.current) }, [])

  useEffect(() => {
    const t = setTimeout(() => {
      setName(profile.name)
      setBio(profile.bio)
      setLocation(profile.location ?? "")
      setWebsite(profile.website ?? "")
      setStatus(profile.status)
      setStatusIcon(profile.statusIcon ?? null)
      setLastfm(profile.lastfmUsername ?? "")
    }, 0)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile.username])

  const style = (patch: Partial<typeof profile>) => {
    viewerActions.updateProfile(patch)
    saveLater(patch)
  }

  const saveProfile = async () => {
    const opt = EXPIRY.find((e) => e.value === expiry)!
    const statusExpiresAt = status.trim() && opt.ms ? new Date(now + opt.ms).toISOString() : null
    const patch = { name: name.trim() || profile.name, bio, location: location.trim(), website: website.trim(), status: status.trim(), statusExpiresAt, statusIcon: status.trim() ? statusIcon : null }
    if (savedTimer.current) clearTimeout(savedTimer.current)
    setProfileSaveState("saving")
    try {
      const res = await updateProfile(patch, me.id)
      if (!res.ok) {
        setProfileSaveState("idle")
        toast.error(res.error)
        return
      }
      viewerActions.updateProfile(patch)
      setProfileSaveState("saved")
      savedTimer.current = setTimeout(() => setProfileSaveState("idle"), 1600)
    } catch {
      setProfileSaveState("idle")
      toast.error(t("settings.profile.saveFailed"))
    }
  }

  const candidates = isMockMode ? users.filter((u) => u.id !== currentUser.id && !u.isPrivate) : people.filter((u) => u.id !== me.id)
  const toggleTop = (id: string) => {
    const has = profile.top4.includes(id)
    if (!has && profile.top4.length >= 4) {
      toast(t("settings.style.top4Limit"), { description: t("settings.style.top4LimitDesc") })
      return
    }
    style({ top4: has ? profile.top4.filter((x) => x !== id) : [...profile.top4, id] })
  }


  return (
    <>
      <Card id="profile" className="scroll-mt-20 gap-0 py-0">
        <CardHeader className="pt-5">
          <CardTitle>{t("settings.profile.title")}</CardTitle>
          <CardDescription>{t("settings.profile.desc")}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 pt-4 pb-5 sm:grid-cols-2">
          {!isMockMode && <ProfilePhotos />}
          <div className="grid gap-1.5">
            <Label htmlFor="name">{t("settings.profile.name")}</Label>
            <Input id="name" value={name} maxLength={50} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="username">{t("settings.profile.username")}</Label>
            <div className="flex h-9 overflow-hidden rounded-md border border-input bg-subtle">
              <span className="flex items-center border-r px-3 font-mono text-xs text-muted-foreground">lumyn.space/</span>
              <input id="username" value={profile.username} readOnly className="min-w-0 flex-1 bg-transparent px-3 text-sm text-muted-foreground outline-none" />
            </div>
          </div>
          <div className="grid gap-1.5 sm:col-span-2">
            <Label htmlFor="status">{t("settings.profile.status")}</Label>
            <div className="relative">
              <Input id="status" value={status} maxLength={140} onChange={e => setStatus(e.target.value)} className="pl-10" placeholder={t("settings.profile.statusPlaceholder")} />
              <Popover open={iconsOpen} onOpenChange={setIconsOpen}>
                <PopoverTrigger asChild><button type="button" aria-label={t("settings.profile.status")} className="absolute inset-y-0 left-0 grid w-9 place-items-center text-foreground">
                  {isStatusIconKey(statusIcon) ? <StatusIcon icon={statusIcon}/> : <Quote className="size-4"/>}
                </button></PopoverTrigger>
                <PopoverContent align="start" className="grid w-auto grid-cols-5 gap-1">
                  {STATUS_ICON_KEYS.map(k => <Hint key={k} content={t(STATUS_LABEL_KEYS[k])}><button type="button" aria-label={t(STATUS_LABEL_KEYS[k])} aria-pressed={statusIcon === k}
                    className="grid size-10 place-items-center rounded-lg text-foreground hover:bg-muted aria-pressed:bg-muted"
                    onClick={() => { setStatusIcon(statusIcon === k ? null : k); if (!status.trim()) setStatus(t(STATUS_LABEL_KEYS[k])); setIconsOpen(false) }}>
                    <StatusIcon icon={k}/>
                  </button></Hint>)}
                </PopoverContent>
              </Popover>
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="inline-flex items-center gap-1 text-xs text-muted-foreground"><Timer className="size-3.5" /> {t("settings.profile.expiresIn")}</span>
              <Segmented id="expiry" value={expiry} onChange={setExpiry} options={EXPIRY.map((e) => ({ value: e.value, label: t(e.labelKey) }))} />
            </div>
          </div>
          <div className="grid gap-1.5 sm:col-span-2">
            <Label htmlFor="bio">{t("settings.profile.bio")}</Label>
            <FormattedTextarea id="bio" value={bio} onValueChange={setBio} maxLength={300} className="min-h-24" />
          </div>
          <fieldset className="grid min-w-0 gap-4 rounded-xl bg-subtle p-4 sm:col-span-2 sm:grid-cols-2"><legend className="px-1 text-sm font-medium">Деталі профілю</legend>
            <div className="grid min-w-0 gap-1.5"><Label htmlFor="location">Місце</Label><Input id="location" value={location} maxLength={60} onChange={event => setLocation(event.target.value)} placeholder="Місто або країна" /><p className="text-xs text-muted-foreground">Лише те, чим хочете поділитися.</p></div>
            <div className="grid min-w-0 gap-1.5"><Label htmlFor="website">Сайт</Label><Input id="website" value={website} maxLength={120} inputMode="url" autoCapitalize="none" autoCorrect="off" onChange={event => setWebsite(event.target.value)} placeholder="https://example.com" /><p className="text-xs text-muted-foreground">З’явиться як посилання у профілі.</p></div>
          </fieldset>
        </CardContent>
        <CardFooter className="justify-between py-3">
          <span className="text-sm text-muted-foreground tabular">{bio.length}/300</span>
          <span className="sr-only" role="status">{profileSaveState === "saved" ? t("settings.profile.saved") : ""}</span>
          <Button size="sm" className="min-w-24" onClick={saveProfile} disabled={profileSaveState === "saving"} aria-busy={profileSaveState === "saving"}>
            {profileSaveState === "saved" && <Check aria-hidden="true" className="settings-saved-icon" />}
            {t("common.save")}
          </Button>
        </CardFooter>
      </Card>

      <Card id="style" className="scroll-mt-20 gap-0 py-0">
        <CardHeader className="pt-5">
          <CardTitle>{t("settings.style.title")}</CardTitle>
          <CardDescription>{t("settings.style.desc")}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-6 pt-4 pb-5 lg:grid-cols-[1fr_260px]">
          <div className="space-y-6">
            <div>
              <Label className="mb-2.5">{t("settings.style.accent")}</Label>
              <div className="flex flex-wrap items-center gap-2.5">
                {ACCENTS.map((a) => {
                  const active = profile.accentColor === a.value
                  return (
                    <Hint key={a.value} content={a.name}><button type="button" onClick={() => style({ accentColor: a.value })} aria-label={a.name} aria-pressed={active} className="relative grid size-9 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring">
                      {active && <motion.span layoutId="accent-ring" transition={{ type: "spring", stiffness: 500, damping: 32 }} className="absolute inset-0 rounded-full ring-2" style={{ ["--tw-ring-color" as string]: a.value }} />}
                      <span className="size-7 rounded-full shadow-inner transition-transform hover:scale-110" style={{ background: a.value }} />
                      {active && <Check className="absolute size-3.5" style={{ color: a.value === "#a3e635" || a.value === "#ffb224" || a.value === "#7dd3fc" ? "#000" : "#fff" }} />}
                    </button></Hint>
                  )
                })}
                <Hint content={t("settings.style.customColor")}><button type="button" disabled={!isMockMode && !me.id} aria-label={t("settings.style.customColor")} onClick={() => setCustomAccent(true)} className="relative grid size-9 cursor-pointer place-items-center rounded-full border border-dashed text-muted-foreground transition-colors hover:text-foreground disabled:opacity-40">
                  <Pipette className="size-4" />
                </button></Hint>
                <span className="font-mono text-xs text-muted-foreground">{profile.accentColor}</span>
              </div>
            </div>

            {customAccent && <ColorPickerDialog initialColor={profile.accentColor} title={t("settings.style.customColor")} onApply={accentColor => style({ accentColor })} onClose={() => setCustomAccent(false)} />}
            <ProfileThemePicker disabled={!isMockMode && !me.id} value={profile.profileTheme ?? null} accent={profile.accentColor} onChange={(profileTheme, accentColor) => style({ profileTheme, ...(accentColor ? { accentColor } : {}) })} />
            <div style={accentVars(profile.accentColor)}>
              <Label className="mb-2.5">{t("settings.style.banner")}</Label>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                {BANNERS.map((b) => {
                  const active = profile.bannerStyle === b.value
                  return (
                    <button key={b.value} type="button" onClick={() => style({ bannerStyle: b.value })} className="group text-left outline-none">
                      <span className={cn("relative block h-14 overflow-hidden rounded-lg ring-offset-2 ring-offset-background transition-shadow", active ? "ring-2 ring-[var(--accent-user)]" : "ring-1 ring-border group-hover:ring-foreground/30")}>
                        <BannerArt style={b.value} coverUrl={isMockMode ? currentUser.coverUrl : me.coverUrl} />
                      </span>
                      <span className={cn("mt-1.5 block text-xs", active ? "font-medium" : "text-muted-foreground")}>{t(b.labelKey)}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            <div>
              <Label className="mb-1">{t("settings.style.top4")}</Label>
              <p className="mb-2.5 text-xs text-muted-foreground">{t("settings.style.top4Desc")}</p>
              <div className="flex flex-wrap gap-2">
                {candidates.length === 0 && <p className="text-xs text-muted-foreground">{t("settings.style.top4Empty")}</p>}
                {candidates.map((u) => {
                  const idx = profile.top4.indexOf(u.id)
                  const on = idx >= 0
                  return (
                    <button key={u.id} type="button" onClick={() => toggleTop(u.id)} aria-pressed={on} className={cn("flex items-center gap-2 rounded-full border py-1 pr-3 pl-1 text-sm transition-colors", on ? "border-foreground/30 bg-muted" : "text-muted-foreground hover:text-foreground")}>
                      <span className="relative">
                        <UserAvatar user={u} size="sm" className="size-6" />
                        {on && <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} className="absolute -top-1 -right-1 grid size-3.5 place-items-center rounded-full bg-foreground font-mono text-[9px] text-background">{idx + 1}</motion.span>}
                      </span>
                      {u.name.split(" ")[0]}
                      {isMockMode && followingIds.has(u.id) && !on && <span className="text-[10px] text-muted-foreground">· {t("settings.style.reading")}</span>}
                    </button>
                  )
                })}
              </div>
            </div>

            <div>
              <Label className="mb-2.5"><Music2 className="size-4" /> {t("settings.style.nowPlaying")}</Label>
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  value={lastfm}
                  maxLength={15}
                  placeholder={t("settings.style.lastfmPlaceholder")}
                  aria-label={t("settings.style.lastfmPlaceholder")}
                  className="max-w-56"
                  onChange={(e) => setLastfm(e.target.value)}
                  onBlur={() => {
                    if (lastfm.trim() === (profile.lastfmUsername ?? "")) return
                    style({ lastfmUsername: lastfm.trim() })
                  }}
                />
                <span className="text-xs text-muted-foreground">
                  {lastfmHintBefore}<a href="https://www.last.fm/settings/applications" target="_blank" rel="noreferrer" className="underline">Last.fm</a>{lastfmHintAfter}
                </span>
              </div>
              <ProfileTrackEditor />
            </div>
          </div>
          <div className="lg:sticky lg:top-20 lg:self-start">
            <p className="mb-2 text-xs font-medium text-muted-foreground">{t("settings.style.preview")}</p>
            <StylePreview />
          </div>
        </CardContent>
      </Card>

      <Card id="appearance" className="scroll-mt-20 gap-0 py-0">
        <CardHeader className="pt-5">
          <CardTitle>{t("settings.theme.title")}</CardTitle>
          <CardDescription>{t("settings.theme.desc")}</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-3 gap-3 pt-4 pb-5">
          {(["system", "light", "dark"] as const).map((m) => {
            const active = mounted && theme === m
            return (
              <button key={m} onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); switchTheme(m, { x: r.left + r.width / 2, y: r.top + r.height / 2 }) }} className="group text-left outline-none">
                <div className={cn("relative rounded-lg p-0.5 transition-shadow", active ? "ring-2 ring-brand" : "ring-1 ring-transparent group-hover:ring-border")}>
                  <ThemePreview mode={m} />
                </div>
                <p className={cn("mt-2 text-sm", active ? "font-medium" : "text-muted-foreground")}>{t(m === "system" ? "settings.theme.system" : m === "light" ? "settings.theme.light" : "settings.theme.dark")}</p>
              </button>
            )
          })}
        </CardContent>
      </Card>

      <DesktopNavigationSettings />

      <Card id="language" className="scroll-mt-20 gap-0 py-0">
        <CardHeader className="pt-5">
          <CardTitle>{t("settings.language.title")}</CardTitle>
          <CardDescription>{t("settings.language.desc")}</CardDescription>
        </CardHeader>
        <CardContent className="pt-2 pb-5">
          <LanguageSwitcher variant="list" />
        </CardContent>
      </Card>

      <CalmSettings />

      <Card id="danger" className="scroll-mt-20 gap-0 border-destructive/40 py-0">
        <CardHeader className="pt-5">
          <CardTitle>{t("settings.danger.title")}</CardTitle>
          <CardDescription>{t("settings.danger.desc")}</CardDescription>
        </CardHeader>
        <CardFooter className="mt-5 justify-between border-destructive/30 bg-destructive/5 py-3">
          {isMockMode ? <Button variant="ghost" size="sm" onClick={() => { viewerActions.reset(); toast(t("settings.danger.resetToast")) }}>{t("settings.danger.resetDemo")}</Button> : <span />}
          {isMockMode ? <Button variant="destructive" size="sm" onClick={() => toast.error(t("settings.danger.deleteDemo"))}>{t("settings.danger.delete")}</Button> : <DeleteAccountButton />}
        </CardFooter>
      </Card>
    </>
  )
}

"use server"

import { getSupabaseServerClient } from "@/lib/supabase/server"
import { getSupabaseServiceClient } from "@/lib/supabase/service"
import type { BannerStyle, DmPolicy, FeedPrefs, ReportReason } from "@/types"
import type { Json, ProfileFeature, ProfileRow, ReportTarget } from "@/types/database"
import type { ActionResult } from "./posts"
import { isStatusIconKey } from "@/components/status-icon"
import { validBirthYear } from "@/lib/birth-year"
import { readProfileTheme, type ProfileTheme } from "@/lib/profile-theme"
import { PROFILE_AUDIO_BUCKET, readProfileTrack, type ProfileTrack } from "@/lib/profile-track"
import { audioMime } from "@/lib/audio-media"
import { readProfileFeature } from "@/lib/profiles"
import { profileWebsite } from "@/lib/profile-details"
import {
  INVITE_CODE_RE,
  INVITE_FORMAT_MESSAGE,
  INVITE_INVALID_MESSAGE,
  INVITE_REQUIRED_MESSAGE,
  normalizeInviteCode,
  type OnboardingField,
} from "@/lib/onboarding"

const mockDelay = (ms = 250) => new Promise((r) => setTimeout(r, ms))

async function session() {
  const supabase = await getSupabaseServerClient()
  if (!supabase) return { supabase: null, me: null } as const
  const { data } = await supabase.auth.getClaims()
  return { supabase, me: (data?.claims?.sub as string | undefined) ?? null } as const
}

const HANDLE_RE = /^[a-z0-9_]{3,24}$/
const RESERVED = new Set([
  "settings", "terms", "privacy", "login", "api", "about", "welcome", "updates", "demo", "projects",
  "onboarding", "guidelines", "contact", "admin", "support", "help",
  "explore", "notifications", "messages", "post", "auth", "design",
  "communities", "c", "u", "me", "app", "www", "mail", "root",
])
const HEX_RE = /^#[0-9a-f]{6}$/


export async function updateProfile(input: {
  name?: string
  bio?: string
  location?: string
  website?: string
  status?: string
  statusExpiresAt?: string | null
  statusIcon?: string | null
  accentColor?: string
  profileTheme?: ProfileTheme | null
  bannerStyle?: BannerStyle
  top4?: string[]
  featured?: ProfileFeature | null
  nowPlaying?: { title: string; artist: string } | null
  profileTrack?: ProfileTrack | null
  lastfmUsername?: string
  avatarUrl?: string | null
  coverUrl?: string | null
}, expectedOwner?: string): Promise<ActionResult> {
  if (input.location !== undefined && (typeof input.location !== "string" || input.location.trim().length > 60)) return { ok: false, error: "Місце має містити не більше 60 символів" }
  const website = input.website !== undefined ? profileWebsite(input.website) : undefined
  if (website === null) return { ok: false, error: "Вкажіть коректний сайт (http або https), до 120 символів" }
  if (input.accentColor && !HEX_RE.test(input.accentColor)) return { ok: false, error: "Колір має бути у форматі #rrggbb" }
  if (input.profileTheme !== undefined && input.profileTheme !== null && !readProfileTheme(input.profileTheme)) return { ok: false, error: "Перевірте кольори палітри та напрямок градієнта (0–360°)" }
  if (input.top4 && input.top4.length > 4) return { ok: false, error: "Не більше 4 людей у топі" }
  for (const url of [input.avatarUrl, input.coverUrl])
    if (url && (!/^https:\/\//.test(url) || url.length > 500)) return { ok: false, error: "Некоректне посилання на фото" }
  const { supabase, me } = await session()
  if (!supabase) return mockDelay().then(() => ({ ok: true, mock: true }))
  if (!me) return { ok: false, error: "Увійдіть" }
  if (expectedOwner !== undefined && expectedOwner !== me) return { ok: false, error: "Акаунт змінився. Налаштування не збережено" }

  const profileTrack = readProfileTrack(input.profileTrack)
  if (input.profileTrack !== undefined && input.profileTrack !== null) {
    if (!profileTrack || !profileTrack.path.startsWith(`${me}/`)) return { ok: false, error: "Некоректне аудіо профілю" }
    const bucket = supabase.storage.from(PROFILE_AUDIO_BUCKET)
    const [audio, cover] = await Promise.all([bucket.info(profileTrack.path), profileTrack.cover ? bucket.info(profileTrack.cover) : null])
    if (!audio.data || !audioMime(audio.data.contentType) || (cover && !["image/jpeg", "image/png", "image/webp"].includes(cover.data?.contentType ?? ""))) {
      return { ok: false, error: "Файл аудіо або обкладинки недоступний" }
    }
  }

  if (input.featured !== undefined && input.featured !== null) {
    const feature = readProfileFeature(input.featured)
    if (!feature) return { ok: false, error: "Некоректне закріплення" }
    const result = feature.kind === "post"
      ? await supabase.from("posts").select("id").eq("id", feature.id).eq("author_id", me).eq("audience", "public").eq("mode", "permanent").is("reply_to", null).is("repost_of", null).maybeSingle()
      : await supabase.from("projects").select("id").eq("id", feature.id).eq("owner_id", me).maybeSingle()
    if (!result.data || result.error) return { ok: false, error: "Можна закріпити лише власний проєкт або публічний постійний допис" }
  }

  const patch: Partial<ProfileRow> = {}
  if (input.name !== undefined) patch.display_name = input.name.slice(0, 50)
  if (input.bio !== undefined) patch.bio = input.bio.slice(0, 300)
  if (input.location !== undefined) patch.location = input.location.trim()
  if (website !== undefined) patch.website = website
  if (input.status !== undefined) patch.status = input.status.slice(0, 140)
  if (input.statusExpiresAt !== undefined) patch.status_expires_at = input.statusExpiresAt
  if (input.accentColor) patch.accent_color = input.accentColor
  if (input.bannerStyle) patch.banner_style = input.bannerStyle
  if (input.avatarUrl !== undefined) patch.avatar_url = input.avatarUrl
  if (input.coverUrl !== undefined) patch.cover_url = input.coverUrl
  if (input.lastfmUsername && !/^[A-Za-z][\w-]{1,14}$/.test(input.lastfmUsername.trim()))
    return { ok: false, error: "Некоректний нік Last.fm" }
  const changesWidgets = input.profileTrack !== undefined || input.featured !== undefined || input.top4 !== undefined || input.nowPlaying !== undefined || input.lastfmUsername !== undefined || input.profileTheme !== undefined
  if (changesWidgets) {
    let stored = false
    for (let attempt = 0; attempt < 3; attempt++) {
      const { data, error: readError } = await supabase.from("profiles").select("widgets,updated_at").eq("id", me).single()
      if (readError || !data) return { ok: false, error: "Не вдалося прочитати налаштування профілю" }
      const widgets = { ...((data.widgets as Record<string, Json>) ?? {}) }
      if (input.top4 !== undefined) widgets.top4 = input.top4
      if (input.featured === null) delete widgets.featured
      else if (input.featured) widgets.featured = { kind: input.featured.kind, id: input.featured.id }
      if (input.nowPlaying !== undefined) widgets.now_playing = input.nowPlaying
      if (input.profileTrack !== undefined) {
        delete widgets.now_playing
        if (profileTrack) widgets.profile_track = { title: profileTrack.title, path: profileTrack.path, ...(profileTrack.artist ? { artist: profileTrack.artist } : {}), ...(profileTrack.cover ? { cover: profileTrack.cover } : {}) }
        else delete widgets.profile_track
      }
      if (input.lastfmUsername !== undefined) {
        if (input.lastfmUsername.trim()) widgets.lastfm_username = input.lastfmUsername.trim()
        else delete widgets.lastfm_username
      }
      if (input.profileTheme !== undefined) {
        if (input.profileTheme === null) delete widgets.profile_theme
        else widgets.profile_theme = readProfileTheme(input.profileTheme) as unknown as Json
      }
      delete widgets.spotify_token
      delete widgets.spotify_refresh
      const result = await supabase.from("profiles").update({ ...patch, widgets }).eq("id", me).eq("updated_at", data.updated_at).select("id").maybeSingle()
      if (result.error) return { ok: false, error: "Не вдалося зберегти налаштування профілю" }
      if (result.data) { stored = true; break }
    }
    if (!stored) return { ok: false, error: "Профіль уже змінено в іншому вікні. Повторіть збереження" }
  }
  const { error } = !changesWidgets && Object.keys(patch).length ? await supabase.from("profiles").update(patch).eq("id", me) : { error: null }
  if (error) return { ok: false, error: error.message }
  if (input.statusIcon !== undefined) {
    const icon = input.statusIcon && isStatusIconKey(input.statusIcon) ? input.statusIcon : null
    const { error: iconErr } = await supabase.from("profiles").update({ status_icon: icon } as never).eq("id", me)
    if (iconErr) return { ok: false, error: "Іконку статусу не збережено: запустіть apply-pending-3.sql" }
  }
  return { ok: true }
}

export async function saveFeedPrefs(prefs: FeedPrefs): Promise<ActionResult> {
  const clamp = (n: number) => Math.min(1, Math.max(0, Number.isFinite(n) ? n : 0.5))
  const { supabase, me } = await session()
  if (!supabase) return { ok: true, mock: true }
  if (!me) return { ok: false, error: "Увійдіть" }
  const { error } = await supabase
    .from("profiles")
    .update({ feed_prefs: { social: clamp(prefs.social), media: clamp(prefs.media) } })
    .eq("id", me)
  return error ? { ok: false, error: error.message } : { ok: true }
}

export async function updatePrivacy(input: { isPrivate?: boolean; dmPolicy?: DmPolicy; hideFollowing?: boolean }): Promise<ActionResult> {
  const { supabase, me } = await session()
  if (!supabase) return mockDelay().then(() => ({ ok: true, mock: true }))
  if (!me) return { ok: false, error: "Увійдіть" }
  const patch: Partial<ProfileRow> = {}
  if (input.isPrivate !== undefined) patch.is_private = input.isPrivate
  if (input.dmPolicy) patch.dm_policy = input.dmPolicy
  if (input.hideFollowing !== undefined) patch.hide_following = input.hideFollowing
  const { error } = await supabase.from("profiles").update(patch).eq("id", me)
  return error ? { ok: false, error: error.message } : { ok: true }
}


type RelTable = "close_friends" | "blocks" | "mutes"
const REL_COLS: Record<RelTable, [string, string]> = {
  close_friends: ["owner_id", "friend_id"],
  blocks: ["blocker_id", "blocked_id"],
  mutes: ["muter_id", "muted_id"],
}

async function toggleRelation(table: RelTable, targetId: string, on: boolean): Promise<ActionResult> {
  const { supabase, me } = await session()
  if (!supabase) return mockDelay(200).then(() => ({ ok: true, mock: true }))
  if (!me) return { ok: false, error: "Увійдіть" }
  const [a, b] = REL_COLS[table]
  const row = { [a]: me, [b]: targetId }
  const { error } = on
    ? await supabase.from(table).upsert(row as never, { ignoreDuplicates: true })
    : await supabase.from(table).delete().match(row)
  return error ? { ok: false, error: error.message } : { ok: true }
}

export async function setCloseFriend(userId: string, on: boolean) {
  return toggleRelation("close_friends", userId, on)
}
export async function setBlocked(userId: string, on: boolean) {
  return toggleRelation("blocks", userId, on)
}
export async function setMuted(userId: string, on: boolean) {
  return toggleRelation("mutes", userId, on)
}

export async function reportContent(input: {
  targetType: ReportTarget
  targetId: string
  reason: ReportReason
  details?: string
}): Promise<ActionResult> {
  const { supabase, me } = await session()
  if (!supabase) return mockDelay(400).then(() => ({ ok: true, mock: true }))
  if (!me) return { ok: false, error: "Увійдіть, щоб поскаржитися" }
  const { error } = await supabase.from("reports").insert({
    reporter_id: me,
    target_type: input.targetType,
    target_id: input.targetId,
    reason: input.reason,
    details: (input.details ?? "").slice(0, 1000),
  })
  return error ? { ok: false, error: error.message } : { ok: true }
}


export async function checkHandle(handle: string, opts?: { forReservation?: boolean }): Promise<ActionResult<{ available: boolean; reservedByMe?: boolean }>> {
  const h = handle.trim().toLowerCase()
  if (RESERVED.has(h)) return { ok: true, data: { available: false } }
  if (!HANDLE_RE.test(h)) return { ok: true, data: { available: false } }
  const supabase = await getSupabaseServerClient()
  if (!supabase) {
    const { takenHandles } = await import("@/lib/mock-data")
    await mockDelay(220)
    return { ok: true, mock: true, data: { available: !takenHandles.has(h) } }
  }
  const { data, error } = await supabase.rpc("is_handle_available", { p_handle: h })
  if (error) return { ok: false, error: error.message }

  if (opts?.forReservation) {
    if (data) return { ok: true, data: { available: true } }
    const { data: claims } = await supabase.auth.getClaims()
    const me = claims?.claims?.sub as string | undefined
    if (me) {
      const { data: user } = await supabase.auth.getUser()
      const email = user.user?.email?.toLowerCase()
      if (email) {
        const { data: res } = await supabase.from("reserved_handles").select("email").eq("handle", h).maybeSingle()
        if (res && res.email === email) {
          return { ok: true, data: { available: false, reservedByMe: true } }
        }
      }
    }
    return { ok: true, data: { available: false } }
  }

  if (data) return { ok: true, data: { available: true } }
  const { data: claims } = await supabase.auth.getClaims()
  const me = claims?.claims?.sub as string | undefined
  if (!me) return { ok: true, data: { available: false } }
  const { data: mine } = await supabase.from("profiles").select("id").eq("id", me).eq("username", h).maybeSingle()
  return { ok: true, data: { available: Boolean(mine) } }
}

export async function getOnboardingStatus(): Promise<
  ActionResult<{ onboarded: boolean; username: string; inviteRequired: boolean; needsMigration: boolean }>
> {
  const { supabase, me } = await session()
  if (!supabase) return { ok: true, mock: true, data: { onboarded: false, username: "", inviteRequired: true, needsMigration: false } }
  if (!me) return { ok: false, error: "Увійдіть" }
  const [{ data: prof }, req] = await Promise.all([
    supabase.from("profiles").select("username, onboarded_at").eq("id", me).maybeSingle(),
    supabase.rpc("invite_required"),
  ])
  const needsMigration = Boolean(req.error)
  return {
    ok: true,
    data: {
      onboarded: Boolean(prof?.onboarded_at),
      username: prof?.username ?? "",
      inviteRequired: needsMigration ? true : Boolean(req.data),
      needsMigration,
    },
  }
}

export async function reserveHandle(handle: string, email: string): Promise<ActionResult> {
  const h = handle.trim().toLowerCase()
  if (RESERVED.has(h)) return { ok: false, error: "Цей нік зарезервовано" }
  const e = email.trim().toLowerCase()
  if (!HANDLE_RE.test(h)) return { ok: false, error: "Нік: 3–24 символи, латиниця, цифри, _" }
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) return { ok: false, error: "Перевірте пошту" }
  const supabase = await getSupabaseServerClient()
  if (!supabase) {
    const { takenHandles } = await import("@/lib/mock-data")
    await mockDelay(600)
    return takenHandles.has(h) ? { ok: false, error: "Цей нік уже зайнятий" } : { ok: true, mock: true }
  }
  const { data, error } = await supabase.rpc("reserve_handle", { p_handle: h, p_email: e })
  if (error) return { ok: false, error: error.message }
  return data ? { ok: true } : { ok: false, error: "Нік зайнятий або на цю пошту вже є бронь" }
}

type OnboardingResult<T = undefined> = ActionResult<T> & { field?: OnboardingField }

const ONBOARDING_ERRORS: Record<string, { message: string; field: OnboardingField }> = {
  "invite required": { message: INVITE_REQUIRED_MESSAGE, field: "inviteCode" },
  "invalid invite": { message: INVITE_INVALID_MESSAGE, field: "inviteCode" },
  "username taken": { message: "Цей нік уже зайнятий", field: "username" },
  "username reserved": { message: "Цей нік заброньовано на іншу пошту", field: "username" },
  "invalid username": { message: "Нік: 3–24 символи, латиниця, цифри, _", field: "username" },
  "already onboarded": { message: "Ви вже пройшли онбординг", field: null },
  "min age": { message: "Lumyn доступний з 16 років", field: "birthYear" },
  "birth_year can be set only once": { message: "Рік народження вже вказано", field: "birthYear" },
}

function onboardingFailure(key: string): { ok: false; error: string; field?: OnboardingField } {
  const entry = ONBOARDING_ERRORS[key]
  return entry ? { ok: false, error: entry.message, field: entry.field } : { ok: false, error: key }
}

/**
 * Read-only invite lookup for the invite step. RLS hides other people's invites,
 * so this uses the server-only service client and never consumes the code.
 */
export async function checkInviteCode(code: string): Promise<OnboardingResult<{ valid: boolean }>> {
  const normalized = normalizeInviteCode(code)
  if (!INVITE_CODE_RE.test(normalized)) return { ok: false, error: INVITE_FORMAT_MESSAGE, field: "inviteCode" }
  const supabase = await getSupabaseServerClient()
  if (!supabase) {
    const { DEMO_INVITE_CODES } = await import("@/lib/mock-data")
    await mockDelay(220)
    return { ok: true, data: { valid: DEMO_INVITE_CODES.includes(normalized) } }
  }
  const { data: claims } = await supabase.auth.getClaims()
  const userId = claims?.claims?.sub
  if (!userId) return { ok: false, error: "Не вдалося перевірити інвайт. Увійдіть ще раз.", field: "inviteCode" }

  const service = getSupabaseServiceClient()
  if (!service) return { ok: false, error: "Не вдалося перевірити інвайт. Спробуйте ще раз.", field: "inviteCode" }
  const { data, error } = await service
    .from("invites")
    .select("code")
    .eq("code", normalized)
    .is("used_by", null)
    .neq("inviter_id", userId)
    .maybeSingle()
  if (error) return { ok: false, error: "Не вдалося перевірити інвайт. Спробуйте ще раз.", field: "inviteCode" }
  return { ok: true, data: { valid: Boolean(data) } }
}

export async function completeOnboarding(input: {
  username: string
  birthYear: number
  inviteCode: string
  accentColor: string
}): Promise<OnboardingResult> {
  const username = input.username.trim().toLowerCase()
  if (!HANDLE_RE.test(username)) return onboardingFailure("invalid username")
  if (!validBirthYear(input.birthYear))
    return { ok: false, error: "Вкажіть коректний рік народження. Lumyn доступний з 16 років", field: "birthYear" }
  const supabase = await getSupabaseServerClient()
  if (!supabase) {
    const { DEMO_INVITE_CODES, takenHandles } = await import("@/lib/mock-data")
    await mockDelay(700)
    if (takenHandles.has(username)) return onboardingFailure("username taken")
    if (!DEMO_INVITE_CODES.includes(normalizeInviteCode(input.inviteCode))) return onboardingFailure("invalid invite")
    return { ok: true, mock: true }
  }
  const { error } = await supabase.rpc("complete_onboarding", {
    p_username: username,
    p_birth_year: input.birthYear,
    p_invite_code: normalizeInviteCode(input.inviteCode) || null,
    p_accent: input.accentColor,
  })
  if (error) {
    const key = Object.keys(ONBOARDING_ERRORS).find((k) => error.message.includes(k))
    return key ? onboardingFailure(key) : { ok: false, error: error.message }
  }
  return { ok: true }
}

export async function createInvite(): Promise<ActionResult<{ code: string }>> {
  const { supabase, me } = await session()
  if (!supabase) return { ok: false, error: "У демо-режимі нові інвайти не створюються" }
  if (!me) return { ok: false, error: "Увійдіть" }
  const { data, error } = await supabase.rpc("create_invite")
  if (error) return { ok: false, error: error.message.includes("limit") ? "Усі 5 інвайтів уже використано" : error.message }
  return { ok: true, data: { code: data as string } }
}


export async function deleteAccount(confirmHandle: string): Promise<ActionResult> {
  if (process.env.ACCOUNT_DELETION_JOBS_ENABLED !== "1") return { ok: false, error: "Видалення тимчасово недоступне під час оновлення захисту даних. Спробуйте пізніше." }
  const { supabase, me } = await session()
  if (!supabase) return { ok: false, error: "У демо-режимі акаунт не видаляється" }
  if (!me) return { ok: false, error: "Увійдіть" }
  const { data: prof } = await supabase.from("profiles").select("username").eq("id", me).maybeSingle()
  if (!prof || prof.username !== confirmHandle.trim().toLowerCase()) return { ok: false, error: "Нік не збігається" }
  const { error } = await supabase.rpc("request_account_deletion", { p_username: confirmHandle.trim().toLowerCase() })
  if (error) return { ok: false, error: error.message }
  await supabase.auth.signOut().catch(() => undefined)
  return { ok: true }
}

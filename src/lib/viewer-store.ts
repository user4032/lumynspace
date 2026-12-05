"use client"

import { useSyncExternalStore } from "react"
import type { ProfileFeature } from "@/types/database"
import type { BannerStyle, DmPolicy, FeedPrefs, User } from "@/types"
import { currentUser } from "./mock-data"
import { DEFAULT_ACCENT } from "./accent"
import { isMockMode } from "./env"
import { DEFAULT_CALM, readCalmPreferences, type CalmPreferences } from "./calm-preferences"
import { calendarYear } from "./birth-year"

export type ViewerState = {
  calm: CalmPreferences
  onboarded: boolean
  profile: {
    username: string
    name: string
    bio: string
    location?: string
    website?: string
    status: string
    statusExpiresAt: string | null
    statusIcon?: string | null
    accentColor: string
    profileTheme?: import("@/lib/profile-theme").ProfileTheme | null
    bannerStyle: BannerStyle
    top4: string[]
    nowPlaying: { title: string; artist: string } | null
    lastfmUsername?: string
    featured?: ProfileFeature | null
    profileTrack?: import("@/lib/profile-track").ProfileTrack | null
  }
  feedPrefs: FeedPrefs
  closeFriends: string[]
  blocked: string[]
  muted: string[]
  hiddenPosts: string[]
  bookmarks: string[]
  privacy: {
    isPrivate: boolean
    dmPolicy: DmPolicy
    birthYear: number | null
    showOnline: boolean
    hideFollowing?: boolean
  }
  self?: User | null
  people?: User[]
}

const DEMO_VIEWER: ViewerState = {
  calm: DEFAULT_CALM,
  onboarded: true,
  profile: {
    username: currentUser.username,
    name: currentUser.name,
    bio: currentUser.bio,
    location: currentUser.location ?? "",
    website: currentUser.website ?? "",
    status: currentUser.status,
    statusExpiresAt: currentUser.statusExpiresAt ?? null,
    accentColor: currentUser.accentColor ?? DEFAULT_ACCENT,
    bannerStyle: currentUser.bannerStyle ?? "aurora",
    top4: currentUser.widgets?.top4 ?? [],
    nowPlaying: currentUser.widgets?.now_playing ?? null,
  },
  feedPrefs: { social: 0.5, media: 0.5 },
  closeFriends: ["u_olena", "u_maksym", "u_sofia"],
  blocked: [],
  muted: [],
  hiddenPosts: [],
  bookmarks: [],
  privacy: { isPrivate: false, dmPolicy: "everyone", birthYear: 2004, showOnline: true, hideFollowing: false },
}

const LIVE_VIEWER: ViewerState = {
  calm: DEFAULT_CALM,
  onboarded: true,
  profile: {
    username: "",
    name: "",
    bio: "",
    status: "",
    statusExpiresAt: null,
    accentColor: DEFAULT_ACCENT,
    bannerStyle: "aurora",
    top4: [],
    nowPlaying: null,
  },
  feedPrefs: { social: 0.5, media: 0.5 },
  closeFriends: [],
  blocked: [],
  muted: [],
  hiddenPosts: [],
  bookmarks: [],
  privacy: { isPrivate: false, dmPolicy: "everyone", birthYear: null, showOnline: true, hideFollowing: false },
  self: null,
  people: [],
}

export const DEFAULT_VIEWER: ViewerState = isMockMode ? DEMO_VIEWER : LIVE_VIEWER

const KEY = isMockMode ? "lumyn:viewer:v2" : "lumyn:viewer:live:v1"
type Listener = () => void
const listeners = new Set<Listener>()
let state: ViewerState | null = null

function load(): ViewerState {
  if (typeof window === "undefined") return DEFAULT_VIEWER
  try {
    const raw = window.localStorage.getItem(KEY)
    if (!raw) return DEFAULT_VIEWER
    const parsed = JSON.parse(raw) as Partial<ViewerState>
    return {
      ...DEFAULT_VIEWER,
      ...parsed,
      calm: readCalmPreferences(parsed.calm),
      profile: { ...DEFAULT_VIEWER.profile, ...parsed.profile },
      feedPrefs: { ...DEFAULT_VIEWER.feedPrefs, ...parsed.feedPrefs },
      privacy: { ...DEFAULT_VIEWER.privacy, ...parsed.privacy },
    }
  } catch {
    return DEFAULT_VIEWER
  }
}

function get(): ViewerState {
  state ??= load()
  return state
}

function emit() {
  listeners.forEach((l) => l())
}

function subscribe(l: Listener) {
  listeners.add(l)
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      state = load()
      emit()
    }
  }
  window.addEventListener("storage", onStorage)
  return () => {
    listeners.delete(l)
    window.removeEventListener("storage", onStorage)
  }
}

export function setViewer(update: (s: ViewerState) => ViewerState) {
  state = update(get())
  try {
    window.localStorage.setItem(KEY, JSON.stringify(state))
  } catch {
  }
  emit()
}

export const viewerActions = {
  setCalm: (patch: Partial<CalmPreferences>) => setViewer(s => ({ ...s, calm: readCalmPreferences({ ...s.calm, ...patch }) })),
  updateProfile: (p: Partial<ViewerState["profile"]>) => setViewer((s) => ({ ...s, profile: { ...s.profile, ...p } })),
  updateSelf: (p: Partial<User>) => setViewer((s) => (s.self ? { ...s, self: { ...s.self, ...p } } : s)),
  updatePrivacy: (p: Partial<ViewerState["privacy"]>) => setViewer((s) => ({ ...s, privacy: { ...s.privacy, ...p } })),
  setFeedPrefs: (p: Partial<FeedPrefs>) => setViewer((s) => ({ ...s, feedPrefs: { ...s.feedPrefs, ...p } })),
  toggle: (list: "closeFriends" | "blocked" | "muted" | "hiddenPosts" | "bookmarks", id: string, on?: boolean) =>
    setViewer((s) => {
      const has = s[list].includes(id)
      const next = on ?? !has
      if (next === has) return s
      const updated = { ...s, [list]: next ? [...s[list], id] : s[list].filter((x) => x !== id) }
      if (list === "blocked" && next) {
        updated.closeFriends = updated.closeFriends.filter((x) => x !== id)
        updated.profile = { ...updated.profile, top4: updated.profile.top4.filter((x) => x !== id) }
      }
      return updated
    }),
  completeOnboarding: (p: { username: string; accentColor: string; birthYear: number }) =>
    setViewer((s) => {
      const minor = calendarYear() - p.birthYear < 18
      return {
        ...s,
        onboarded: true,
        profile: { ...s.profile, username: p.username, accentColor: p.accentColor },
        privacy: {
          ...s.privacy,
          birthYear: p.birthYear,
          isPrivate: minor ? true : s.privacy.isPrivate,
          dmPolicy: minor ? "followers" : s.privacy.dmPolicy,
        },
      }
    }),
  reset: () => setViewer(() => DEFAULT_VIEWER),
  hydrate: (next: Omit<ViewerState, "hiddenPosts">) =>
    setViewer((s) => ({
      ...next,
      hiddenPosts: s.hiddenPosts,
      privacy: { ...next.privacy, showOnline: s.privacy.showOnline },
    })),
  setPeople: (people: User[]) => setViewer((s) => ({ ...s, people })),
}

export function useViewer(): ViewerState
export function useViewer<T>(selector: (s: ViewerState) => T): T
export function useViewer<T>(selector?: (s: ViewerState) => T) {
  const s = useSyncExternalStore(subscribe, get, () => DEFAULT_VIEWER)
  return selector ? selector(s) : s
}

export function isMinor(birthYear: number | null | undefined, year = calendarYear()) {
  return birthYear != null && year - birthYear < 18
}

const LIVE_PLACEHOLDER: User = {
  id: "",
  username: "",
  name: "",
  bio: "",
  status: "",
  joinedAt: new Date(0).toISOString(),
  followers: 0,
  following: 0,
  postsCount: 0,
}

export function useMe(): User {
  const { profile, privacy, self } = useViewer()
  return {
    ...(isMockMode ? currentUser : (self ?? LIVE_PLACEHOLDER)),
    username: profile.username,
    name: profile.name,
    bio: profile.bio,
    location: profile.location ?? self?.location,
    website: profile.website ?? self?.website,
    status: profile.status,
    statusExpiresAt: profile.statusExpiresAt,
    statusIcon: profile.statusIcon ?? null,
    accentColor: profile.accentColor,
    profileTheme: profile.profileTheme ?? null,
    bannerStyle: profile.bannerStyle,
    widgets: { top4: profile.top4, now_playing: profile.nowPlaying, featured: profile.featured ?? self?.widgets?.featured, profile_track: profile.profileTrack === undefined ? self?.widgets?.profile_track : profile.profileTrack ?? undefined },
    isPrivate: privacy.isPrivate,
    dmPolicy: privacy.dmPolicy,
    online: privacy.showOnline,
  }
}

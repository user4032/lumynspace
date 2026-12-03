export const SIDEBAR_COOKIE = "lumyn-sidebar-open"
export const SIDEBAR_STORAGE_KEY = "lumyn:sidebar-open"
export const NAVIGATION_COOKIE = "lumyn-desktop-navigation"
export type DesktopNavigationMode = "menu" | "sidebar"

export function parseNavigationMode(value: string | null | undefined): DesktopNavigationMode {
  return value === "sidebar" ? "sidebar" : "menu"
}

export function parseSidebarPreference(value: string | null | undefined): boolean | undefined {
  return value === "true" ? true : value === "false" ? false : undefined
}

export const SIDEBAR_COOKIE = "lumyn-sidebar-open"
export const SIDEBAR_STORAGE_KEY = "lumyn:sidebar-open"

export function parseSidebarPreference(value: string | null | undefined): boolean | undefined {
  return value === "true" ? true : value === "false" ? false : undefined
}

export const CHAT_URL_CACHE_CHANGED = "lumyn:chat-url-cache-changed"
export const chatUrlCache = new Map<string, { url: string; exp: number; owner: string; sessionId: string }>()
export const chatUrlCacheState = { generation: 0 }

export function invalidateChatUrlCache() {
  chatUrlCacheState.generation++
  chatUrlCache.clear()
  if (typeof window !== "undefined") window.dispatchEvent(new window.Event(CHAT_URL_CACHE_CHANGED))
}

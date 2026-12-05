type PresenceState = Record<string, readonly unknown[]>

export function createPresenceStore() {
  let online = new Set<string>()
  const listeners = new Set<() => void>()
  return {
    isOnline: (id: string) => online.has(id),
    subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener) } },
    sync(state: PresenceState) {
      const next = new Set(Object.keys(state).filter(id => state[id].length > 0))
      if (next.size === online.size && [...next].every(id => online.has(id))) return
      online = next
      listeners.forEach(listener => listener())
    },
  }
}

export const presenceStore = createPresenceStore()

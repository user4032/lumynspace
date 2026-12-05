const held = new Set<string>()
const queued = new Set<string>()

export function holdAudioUrl(url?: string) {
  if (url?.startsWith("blob:")) held.add(url)
}

export function releaseAudioUrl(url?: string) {
  if (!url) return
  held.delete(url)
  if (queued.delete(url)) URL.revokeObjectURL(url)
}

export function disposeAudioUrl(url: string) {
  if (held.has(url)) queued.add(url)
  else URL.revokeObjectURL(url)
}

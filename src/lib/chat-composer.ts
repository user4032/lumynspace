export function clearSubmittedPrefix(current: string, submitted: string) {
  if (!submitted) return current
  return current.startsWith(submitted) ? current.slice(submitted.length) : current
}

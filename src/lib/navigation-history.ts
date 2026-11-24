export function isLocalPath(value: unknown): value is string {
  return typeof value === "string" && value.startsWith("/") && !value.startsWith("//") && !/[\\\r\n]/.test(value)
}

export function readBackTrail(value: unknown): string[] {
  return Array.isArray(value) && value.every(isLocalPath) ? value.slice(-100) : []
}

// The Back control exits a run of update articles/pagination in one step.
export function backDistance(trail: string[]): number | null {
  let index = trail.length - 1
  while (index >= 0 && /^\/updates(?:[/?#]|$)/.test(trail[index])) index--
  return index < 0 ? null : trail.length - index
}

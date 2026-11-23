export function audioEnvelope(channels: readonly Float32Array[], bins = 40): number[] {
  const length = channels[0]?.length ?? 0
  if (!length || !channels.length) return []
  const values = Array.from({ length: bins }, (_, index) => {
    const start = Math.floor(index * length / bins), end = Math.floor((index + 1) * length / bins)
    let power = 0, count = 0
    for (const channel of channels) for (let i = start; i < Math.min(end, channel.length); i++) { power += channel[i] ** 2; count++ }
    return count ? Math.sqrt(power / count) : 0
  })
  const peak = Math.max(...values)
  return values.map(value => peak > 0 ? value / peak : 0)
}

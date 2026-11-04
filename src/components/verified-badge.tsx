import { VerifiedBadgeHint } from "@/components/verified-badge-hint"
import { VERIFIED_PATH } from "@/components/verified-path"

export { VERIFIED_PATH }

export function VerifiedBadge(props: { className?: string; shimmer?: boolean }) {
  return <VerifiedBadgeHint {...props} />
}

export function VerifiedMarkStatic({ size = 28, color = "#ededed" }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16">
      <path d={VERIFIED_PATH} fill={color} fillRule="evenodd" />
    </svg>
  )
}

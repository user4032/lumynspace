import { Clock3, Music2 } from "lucide-react"
import { cn } from "@/lib/utils"

type MusicNowCardProps = {
  title: string
  artist: string
  image?: string | null
  href?: string
  elapsed?: string
  elapsedLabel?: string
  className?: string
}

export function MusicNowCard({ title, artist, image, href, elapsed, elapsedLabel, className }: MusicNowCardProps) {
  const card = (
    <div className={cn("music-now-card", className)}>
      <div className="music-now-art" aria-hidden="true">
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element -- обкладинка приходить із Last.fm
          <img src={image} alt="" className="music-now-art-img" />
        ) : (
          <span className="music-now-art-fallback"><Music2 className="size-8" /></span>
        )}
        <span className="music-now-art-fade" />
      </div>
      <div className="music-now-content">
        <span className="music-now-artist">{artist}</span>
        <span className="music-now-title">{title}</span>
        {elapsed ? (
          <span className="music-now-time" title={elapsedLabel} aria-label={elapsedLabel}>
            <Clock3 aria-hidden className="size-3" />
            <span className="tabular-nums">{elapsed}</span>
          </span>
        ) : null}
      </div>
      <span className="music-now-pulse" aria-hidden="true" />
    </div>
  )

  return href ? (
    <a href={href} target="_blank" rel="noreferrer" className="music-now-link">
      {card}
    </a>
  ) : card
}

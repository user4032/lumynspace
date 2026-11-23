import { Headphones, Music2 } from "lucide-react"
import { cn } from "@/lib/utils"

type MusicNowCardProps = {
  title: string
  artist: string
  image?: string | null
  href?: string
  time?: string
  plays?: string
  playsLabel?: string
  progress?: number
  progressLabel?: string
  className?: string
}

export function MusicNowCard({ title, artist, image, href, time, plays, playsLabel, progress, progressLabel, className }: MusicNowCardProps) {
  const card = (
    <div className={cn("profile-widget-card music-now-card", className)}>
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
        {time || plays ? (
          <div className="music-now-meta">
            {time ? <span className="music-now-time" title={progressLabel} aria-label={progressLabel}><span className="tabular-nums">{time}</span></span> : null}
            {plays ? (
              <span className="music-now-plays" title={playsLabel} aria-label={playsLabel}>
                <Headphones aria-hidden className="size-3" />
                <span className="tabular-nums">{plays}</span>
              </span>
            ) : null}
          </div>
        ) : null}
        {typeof progress === "number" ? (
          <div
            className="music-now-progress"
            role="progressbar"
            aria-label={progressLabel}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(Math.min(100, Math.max(0, progress)))}
          >
            <span className="music-now-progress-fill" style={{ width: `${Math.min(100, Math.max(0, progress))}%` }} />
          </div>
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

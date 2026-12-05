"use client"

import type { ReactNode } from "react"
import { Download } from "lucide-react"
import { CachedDownload } from "@/components/cached-download"
import { PhotoLoadFrame } from "@/components/feed/photo-load-frame"
import { PhotoLightbox, usePhotoLightbox } from "@/components/feed/photo-lightbox"
import { useI18n } from "@/lib/i18n/context"

export function PhotoTrigger({ src, name, className, frameClassName, children, caption, label }: {
  src: string
  name: string
  className?: string
  frameClassName?: string
  label?: string
  children: ReactNode
  caption?: string
}) {
  const { t } = useI18n()
  const { index: photoIndex, shared, sources, open: openPhoto, close: closePhoto, viewer: photoViewer, restoreFocus } = usePhotoLightbox()

  return (
    <>
      <button
        type="button"
        className={className}
        aria-label={label ?? t("chat.imageOpen", { name })}
        onClick={event => {
          event.stopPropagation()
          openPhoto(0, event.currentTarget)
        }}
      >
        <PhotoLoadFrame key={src} className={frameClassName}>{children}</PhotoLoadFrame>
      </button>
      {photoIndex !== null && (
        <PhotoLightbox
          photos={[{ url: src, alt: name }]}
          caption={caption}
          index={photoIndex} shared={shared} sources={sources} viewerRef={photoViewer} onClose={closePhoto} onRestoreFocus={restoreFocus}
          download={
            <CachedDownload url={src} name={name} className="photo-viewer-control">
              <Download className="size-5" aria-hidden="true" />
              <span className="sr-only">{t("post.downloadPhoto")}</span>
            </CachedDownload>
          }
        />
      )}
    </>
  )
}

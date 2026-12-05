"use client"

import { useRef, useState, type ReactNode, type Ref } from "react"
import { flushSync } from "react-dom"
import { Dialog } from "radix-ui"
import { ChevronLeft, ChevronRight, Download, X } from "lucide-react"
import { PhotoLoadFrame } from "./photo-load-frame"
import { ZoomablePhoto } from "@/components/zoomable-photo"
import { useT } from "@/lib/i18n/context"

function transitionPhoto(image: HTMLImageElement | null, update: (shared: boolean) => void, destination: () => HTMLImageElement | null) {
  const root = document.documentElement
  if (!image?.naturalWidth || !document.startViewTransition || window.matchMedia("(prefers-reduced-motion: reduce)").matches || root.hasAttribute("data-photo-transition")) {
    update(false)
    return
  }

  const previousName = image.style.viewTransitionName
  let target: HTMLImageElement | null = null
  let previousTargetName = ""
  root.setAttribute("data-photo-transition", "")
  image.style.viewTransitionName = "lumyn-photo"

  const transition = document.startViewTransition(async () => {
    image.style.viewTransitionName = previousName
    flushSync(() => update(true))
    target = destination()
    if (!target) return
    previousTargetName = target.style.viewTransitionName
    target.style.viewTransitionName = "lumyn-photo"
    if (!target.complete) {
      await Promise.race([target.decode().catch(() => {}), new Promise(resolve => setTimeout(resolve, 90))])
    }
  })

  void transition.finished.catch(() => {}).finally(() => {
    image.style.viewTransitionName = previousName
    if (target) target.style.viewTransitionName = previousTargetName
    root.removeAttribute("data-photo-transition")
  })
}

export function usePhotoLightbox() {
  const [opening, setOpening] = useState<{ index: number; shared: boolean; sources: Record<number, string> } | null>(null)
  const launcher = useRef<{ button: HTMLButtonElement; index: number; gallery?: HTMLElement | null }>(null)
  const viewer = useRef<HTMLDivElement>(null)

  return {
    index: opening?.index ?? null,
    shared: opening?.shared ?? false,
    sources: opening?.sources,
    viewer,
    open(index: number, button: HTMLButtonElement, gallery?: HTMLElement | null) {
      launcher.current = { button, index, gallery }
      const sources: Record<number, string> = {}
      for (const thumb of gallery?.querySelectorAll<HTMLButtonElement>("button[data-photo-index]") ?? []) {
        const src = thumb.querySelector("img")?.currentSrc
        if (src) sources[Number(thumb.dataset.photoIndex)] = src
      }
      const image = button.querySelector("img")
      if (image?.currentSrc) sources[index] = image.currentSrc
      transitionPhoto(image, shared => setOpening({ index, shared, sources }), () => viewer.current?.querySelector("[data-viewer-photo] img") ?? null)
    },
    close(currentIndex: number) {
      const source = launcher.current
      const thumbnail = source?.index === currentIndex ? source.button : source?.gallery?.querySelector<HTMLButtonElement>(`button[data-photo-index="${currentIndex}"]`)
      const rect = thumbnail?.getBoundingClientRect()
      const image = viewer.current?.querySelector<HTMLImageElement>("[data-viewer-photo] img") ?? null
      const visible = rect && rect.bottom > 0 && rect.top < window.innerHeight
      const finish = () => setOpening(null)
      if (visible && !image?.closest("[data-zoomed]")) {
        transitionPhoto(image, finish, () => thumbnail?.querySelector("img") ?? null)
      } else {
        finish()
      }
    },
    restoreFocus() {
      launcher.current?.button.focus({ preventScroll: true })
    },
  }
}

export function PhotoLightbox({
  photos,
  index,
  shared,
  sources,
  caption,
  viewerRef,
  onClose,
  onRestoreFocus,
  download,
}: {
  photos: { url: string; alt?: string }[]
  index: number
  shared: boolean
  sources?: Record<number, string>
  caption?: string
  viewerRef: Ref<HTMLDivElement>
  onClose: (index: number) => void
  onRestoreFocus: () => void
  download?: ReactNode
}) {
  const t = useT()
  const [i, setI] = useState(index)
  const multiple = photos.length > 1
  const next = () => setI(x => (x + 1) % photos.length)
  const prev = () => setI(x => (x - 1 + photos.length) % photos.length)
  const close = () => onClose(i)
  const photo = photos[i]
  if (!photo) return null

  return (
    <Dialog.Root open onOpenChange={open => { if (!open) close() }}>
      <Dialog.Portal>
        <Dialog.Overlay data-shared={shared} className="photo-viewer-backdrop fixed inset-0 z-[100] bg-black/95" />
        <Dialog.Content
          ref={viewerRef}
          data-shared={shared}
          className="photo-viewer fixed inset-0 z-[101] flex flex-col text-white outline-none"
          aria-describedby={undefined}
          onClick={event => event.stopPropagation()}
          onCloseAutoFocus={event => {
            event.preventDefault()
            onRestoreFocus()
          }}
          onKeyDown={event => {
            if (!multiple) return
            if (event.key === "ArrowRight") next()
            if (event.key === "ArrowLeft") prev()
          }}
        >
          <Dialog.Title className="sr-only">{t("post.openPhoto")}</Dialog.Title>
          <div className="photo-viewer-toolbar flex items-center justify-between p-3">
            <span className="text-sm tabular-nums text-white/75" aria-live="polite">{multiple ? `${i + 1} / ${photos.length}` : ""}</span>
            <span className="flex items-center gap-1.5">
              <Dialog.Close className="photo-viewer-control order-2" aria-label={t("common.close")}>
                <X className="size-5" />
              </Dialog.Close>
              {download ?? (
                <a
                  href={`${photo.url}${photo.url.includes("?") ? "&" : "?"}download=`}
                  download
                  aria-label={t("post.downloadPhoto")}
                  className="photo-viewer-control"
                >
                  <Download className="size-5" />
                </a>
              )}
            </span>
          </div>

          <div className="relative flex min-h-0 flex-1 items-center justify-center px-2 pb-3">
            <div data-viewer-photo className="size-full min-h-0 min-w-0">
              <PhotoLoadFrame key={i} className="size-full" showLabel>
                <ZoomablePhoto
                  src={sources?.[i] || photo.url}
                  alt={photo.alt ?? ""}
                  className="size-full"
                  onSwipe={multiple ? direction => (direction === "next" ? next : prev)() : undefined}
                  onDismiss={close}
                />
              </PhotoLoadFrame>
            </div>

            {multiple && (
              <>
                <button type="button" aria-label={t("post.previousPhoto")} onClick={prev} className="photo-viewer-control absolute left-3">
                  <ChevronLeft className="size-5" />
                </button>
                <button type="button" aria-label={t("post.nextPhoto")} onClick={next} className="photo-viewer-control absolute right-3">
                  <ChevronRight className="size-5" />
                </button>
              </>
            )}
          </div>

          {caption && <p className="photo-viewer-filmstrip px-4 pt-2 pb-4 text-center text-sm text-white/85">{caption}</p>}
          {multiple && (
            <div className="photo-viewer-filmstrip flex justify-center gap-2 overflow-x-auto p-3">
              {photos.map((p, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setI(idx)}
                  aria-label={`${t("post.openPhoto")} ${idx + 1}`}
                  aria-current={idx === i ? "true" : undefined}
                  className={`size-12 shrink-0 overflow-hidden rounded-md transition-opacity motion-reduce:transition-none ${idx === i ? "ring-2 ring-white" : "opacity-50 hover:opacity-80"}`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- gallery thumbnail */}
                  <img src={sources?.[idx] || p.url} alt="" loading="lazy" className="size-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

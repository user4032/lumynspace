"use client"

import type { ReactNode } from "react"
import { Download, X } from "lucide-react"
import { CachedDownload } from "@/components/cached-download"
import { Button } from "@/components/ui/button"
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { useI18n } from "@/lib/i18n/context"
import { ZoomablePhoto } from "@/components/zoomable-photo"

export function ChatPhoto({ src, name, className, children }: {
  src: string
  name: string
  className?: string
  children: ReactNode
}) {
  const { t } = useI18n()
  return (
    <Dialog>
      <DialogTrigger asChild>
        <button type="button" className={className} aria-label={t("chat.imageOpen", { name })}>{children}</button>
      </DialogTrigger>
      <DialogContent
        showCloseButton={false}
        aria-describedby={undefined}
        overlayClassName="bg-black/90 dark:bg-black/90"
        className="flex max-w-[calc(100%-1rem)] flex-col gap-2 border-0 bg-transparent p-0 text-white shadow-none sm:max-w-[min(92vw,75rem)]"
      >
        <div className="flex items-center justify-end gap-1">
          <DialogTitle className="sr-only">{name}</DialogTitle>
          <CachedDownload url={src} name={name} className="grid size-10 place-items-center rounded-full bg-white/10 hover:bg-white/20">
            <Download size={18} aria-hidden="true" />
            <span className="sr-only">{t("post.downloadPhoto")}</span>
          </CachedDownload>
          <DialogClose asChild>
            <Button variant="ghost" size="icon" className="rounded-full bg-white/10 text-white hover:bg-white/20 hover:text-white" aria-label={t("common.close")}>
              <X />
            </Button>
          </DialogClose>
        </div>
        <ZoomablePhoto key={src} src={src} alt={name} className="h-[min(78dvh,54rem)] w-full" />
      </DialogContent>
    </Dialog>
  )
}

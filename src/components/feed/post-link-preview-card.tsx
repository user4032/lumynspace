"use client"

import Link from "next/link"
import Image from "next/image"
import { ArrowUpRight } from "lucide-react"
import { useI18n } from "@/lib/i18n/context"

export function PostLinkPreviewCard({ id }: { id: string }) {
  const { t } = useI18n()

  return (
    <Link
      href={`/post/${id}`}
      data-post-link-preview
      aria-label={t("post.linkLabel")}
      onClick={(event) => event.stopPropagation()}
      className="group/link mt-3 block overflow-hidden rounded-xl border bg-muted text-inherit outline-none focus-visible:ring-2 focus-visible:ring-brand"
    >
      <span className="relative block w-full" style={{ aspectRatio: "1200 / 630" }}>
        <Image
          src={`/api/og?id=${encodeURIComponent(id)}&v=2`}
          alt={t("post.linkPreview")}
          width={1200}
          height={630}
          unoptimized
          className="size-full object-cover transition-transform duration-300 group-hover/link:scale-[1.02]"
        />
        <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-full bg-black/60 px-2 py-1 text-xs font-medium text-white backdrop-blur">
          <ArrowUpRight className="size-3.5" />
          {t("post.linkLabel")}
        </span>
      </span>
    </Link>
  )
}

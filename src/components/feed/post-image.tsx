"use client"

import Image from "next/image"
import { gifMime } from "@/lib/gif-media"

export function PostImage({
  src,
  alt = "",
  width = 1200,
  height = 800,
  unoptimized = false,
}: {
  src: string
  alt?: string
  width?: number
  height?: number
  unoptimized?: boolean
}) {
  return (
    <Image
      src={src}
      unoptimized={unoptimized || !!gifMime(undefined, src)}
      alt={alt}
      width={width}
      height={height}
      sizes="(max-width: 768px) 100vw, 680px"
      className="max-h-[80vh] w-full object-contain bg-black/5"
    />
  )
}

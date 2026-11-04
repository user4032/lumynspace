import Image, { type ImageProps } from "next/image"
import { protectedPostMediaUrl } from "@/lib/media-path"
import { isPrivatePostMediaEnabled, SUPABASE_URL } from "@/lib/env"

export default function MediaImage(props: ImageProps) {
  const src = typeof props.src === "string" ? protectedPostMediaUrl(props.src, SUPABASE_URL, isPrivatePostMediaEnabled) : props.src
  return <Image {...props} alt={props.alt} src={src} unoptimized={props.unoptimized || (typeof src === "string" && src.startsWith("/api/media/"))} />
}

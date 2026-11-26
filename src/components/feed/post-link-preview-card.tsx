"use client"

import Link from "next/link"
import { PostImage } from "./post-image"

export function PostLinkPreviewCard({ id }: { id: string }) {
  return (
    <div className="mt-3">
      <Link
        href={`/post/${id}`}
        data-post-link-preview
        onClick={(event) => event.stopPropagation()}
        className="group/img relative block overflow-hidden rounded-xl border bg-muted outline-none focus-visible:ring-2 focus-visible:ring-brand"
      >
        <span className="block w-full cursor-pointer">
          <PostImage src="/lumyn.png" width={1672} height={941} unoptimized />
        </span>
      </Link>
    </div>
  )
}

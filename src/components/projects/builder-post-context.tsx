import Link from "next/link"
import type { Post } from "@/types"
import { BUILD_KINDS } from "@/lib/builders"
import { RichText } from "@/components/feed/rich-text"

export function BuilderPostContext({ post }: { post:Post }) {
  if (!post.project && !post.buildContext) return null
  return <div className="mb-3 space-y-2 text-sm">
    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
      {post.buildContext && <span className="rounded-md bg-muted px-2 py-1">{BUILD_KINDS[post.buildContext.kind]}</span>}
      {post.project && <Link href={`/projects/${post.project.id}`} onClick={e=>e.stopPropagation()} className="font-medium hover:underline">{post.project.title}</Link>}
    </div>
    {post.buildContext?.question && <p className="whitespace-pre-wrap rounded-lg border-l-2 border-brand/50 bg-subtle p-3"><span className="mb-1 block text-xs text-muted-foreground">Запитання до читачів</span><RichText text={post.buildContext.question}/></p>}
  </div>
}

import type { Metadata } from "next"
import { connection } from "next/server"
import Link from "next/link"
import { Suspense } from "react"
import { notFound } from "next/navigation"
import { ArrowLeft } from "lucide-react"
import { Button } from "@/components/ui/button"
import { PageHeader } from "@/components/layout/page-header"
import { PostSkeleton } from "@/components/feed/post-card"
import { PostDetail } from "@/components/feed/post-detail"
import { getPost, repliesFor } from "@/lib/mock-data"
import { isMockMode } from "@/lib/env"
import { getPostMetadata, getPostWithReplies } from "@/lib/queries"
import type { Post } from "@/types"
import { articlePlainText } from "@/lib/article-markdown"

async function loadPost(id: string): Promise<{ post: Post; replies: Post[] } | null> {
  if (!isMockMode) return getPostWithReplies(id)
  const post = getPost(id)
  return post ? { post, replies: repliesFor(post.id) } : null
}

export async function generateMetadata({ params }: PageProps<"/post/[id]">): Promise<Metadata> {
  await connection()
  const { id } = await params
  const post = isMockMode
    ? (() => {
        const mock = getPost(id)
        return mock ? { content: mock.content, authorName: mock.author.name } : null
      })()
    : await getPostMetadata(id)
  if (!post) return { title: "Допис не знайдено" }
  const plain = articlePlainText(post.content)
  const title = `${post.authorName}: «${plain.slice(0, 60)}${plain.length > 60 ? "…" : ""}»`
  return {
    title,
    description: plain.slice(0, 160),
    openGraph: { title, description: plain.slice(0, 160), images: [`/api/og?id=${id}&v=3`] },
    twitter: { card: "summary_large_image", images: [`/api/og?id=${id}&v=3`] },
  }
}

async function PostContent({ params }: { params: PageProps<"/post/[id]">["params"] }) {
  await connection()
  const { id } = await params
  const data = await loadPost(id)
  if (!data) notFound()
  let guest = false
  if (!isMockMode) {
    const { getSupabaseServerClient } = await import("@/lib/supabase/server")
    const supabase = await getSupabaseServerClient()
    const { data: claims } = await supabase!.auth.getClaims()
    guest = !claims?.claims?.sub
  }
  return <PostDetail post={data.post} replies={data.replies} guest={guest} />
}

export default function PostPage({ params }: PageProps<"/post/[id]">) {
  return (
    <>
      <PageHeader
        title="Допис"
        back={
          <Button variant="ghost" size="icon-sm" asChild className="-ml-1.5 rounded-full">
            <Link href="/" aria-label="Назад">
              <ArrowLeft />
            </Link>
          </Button>
        }
      />
      <Suspense fallback={<><PostSkeleton media /><PostSkeleton /><PostSkeleton /></>}>
        <PostContent params={params} />
      </Suspense>
    </>
  )
}

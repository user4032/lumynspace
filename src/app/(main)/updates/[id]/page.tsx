import type { Metadata } from "next"
import { Suspense } from "react"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeft } from "lucide-react"
import { BackButton } from "@/components/layout/back-button"
import { ArticleBody } from "@/components/updates/article-body"
import { RichText } from "@/components/feed/rich-text"
import { getPublishedUpdate } from "@/lib/update-queries"
import { updateCategories, updateDate, updateExcerpt } from "@/lib/updates"

export async function generateMetadata({ params }: PageProps<"/updates/[id]">): Promise<Metadata> {
  const article = await getPublishedUpdate((await params).id)
  return article ? { title: article.title, description: updateExcerpt(article), openGraph: { type: "article", title: article.title, publishedTime: article.published_at!, modifiedTime: article.updated_at } } : { title: "Оновлення не знайдено" }
}

export default function UpdatePage({ params }: PageProps<"/updates/[id]">) {
  return <div className="px-4 py-8 sm:px-6">
    <div className="mb-8 flex items-center gap-3"><BackButton/><Link href="/updates" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Усі оновлення</Link></div>
    <Suspense fallback={<p className="text-sm text-muted-foreground">Завантаження статті…</p>}><Article params={params} /></Suspense>
  </div>
}

async function Article({ params }: Pick<PageProps<"/updates/[id]">, "params">) {
  const article = await getPublishedUpdate((await params).id)
  if (!article) notFound()
  return <article>
    <div className="flex flex-wrap items-center gap-3 text-xs"><span className="rounded-full bg-brand/10 px-3 py-1 text-brand">{updateCategories[article.category]}</span><time dateTime={article.published_at!} className="text-muted-foreground">{updateDate(article.published_at!)}</time><span className="text-muted-foreground">Команда Lumyn</span></div>
    <h1 className="mt-5 text-3xl font-semibold tracking-tight wrap-anywhere sm:text-4xl">{article.title}</h1>
    {article.summary && <p className="mt-4 text-lg leading-7 text-muted-foreground wrap-anywhere"><RichText text={article.summary}/></p>}
    <div className="my-7 border-t" />
    <ArticleBody content={article.content} />
  </article>
}

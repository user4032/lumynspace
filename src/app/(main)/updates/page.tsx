import type { Metadata } from "next"
import { Suspense } from "react"
import Link from "next/link"
import { ArrowRight, Newspaper, PenLine } from "lucide-react"
import { Button } from "@/components/ui/button"
import { BackButton } from "@/components/layout/back-button"
import { getPublishedUpdates } from "@/lib/update-queries"
import { getSupabaseServerClient } from "@/lib/supabase/server"
import { UPDATE_PAGE_SIZE, updateCategories, updateDate, updateExcerpt, updatePage } from "@/lib/updates"

export const metadata: Metadata = {
  title: "Оновлення",
  description: "Нові можливості, покращення та новини Lumyn — від команди для спільноти.",
}

export default function UpdatesPage({ searchParams }: PageProps<"/updates">) {
  return <div className="px-4 py-8 sm:px-6">
    <BackButton className="mb-5" />
    <div className="mb-8 pb-3">
      <span className="mb-4 inline-flex items-center gap-2 rounded-full bg-brand/10 px-3 py-1 text-xs font-medium text-brand"><Newspaper className="size-3.5" /> Щоденник Lumyn</span>
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Стаємо кращими разом.</h1>
      <p className="mt-3 max-w-md text-sm leading-6 text-muted-foreground">Нові можливості, маленькі покращення й важливі новини. Усе, що змінюється в Lumyn, — тут.</p>
    </div>
    <Suspense fallback={<p className="text-sm text-muted-foreground">Завантаження оновлень…</p>}>
      <UpdatesList searchParams={searchParams} />
    </Suspense>
  </div>
}

async function UpdatesList({ searchParams }: Pick<PageProps<"/updates">, "searchParams">) {
  const page = updatePage((await searchParams).page)
  const supabase = await getSupabaseServerClient()
  const [result, admin] = await Promise.all([
    getPublishedUpdates(page),
    supabase ? supabase.rpc("is_admin") : Promise.resolve({ data: false }),
  ])
  const { articles, count, error } = result
  return <>
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-sm font-medium">Останні оновлення</h2>
      {admin.data === true && <Button asChild variant="outline" size="sm"><Link href="/admin/updates"><PenLine /> Керувати статтями</Link></Button>}
    </div>
    {error ? <p role="alert" className="rounded-xl border p-6 text-sm text-destructive">Не вдалося завантажити оновлення. Спробуйте ще раз пізніше.</p>
      : articles.length ? <div className="space-y-4">{articles.map((article) => <article key={article.id} data-surface-reveal className="lumyn-content-card group rounded-2xl">
        <Link href={`/updates/${article.id}`} className="block rounded-2xl p-5 outline-none focus-visible:ring-2 focus-visible:ring-ring sm:p-6">
          <div className="mb-4 flex flex-wrap items-center gap-3 text-xs"><span className="rounded-full bg-brand/10 px-2.5 py-1 font-medium text-brand">{updateCategories[article.category]}</span><time dateTime={article.published_at!} className="text-muted-foreground">{updateDate(article.published_at!)}</time></div>
          <h3 className="text-xl font-semibold tracking-tight wrap-anywhere">{article.title}</h3>
          <p className="mt-2 line-clamp-3 text-sm leading-6 text-muted-foreground wrap-anywhere">{updateExcerpt(article)}</p>
          <span className="mt-5 inline-flex items-center gap-2 text-sm font-medium text-brand">Читати оновлення <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" /></span>
        </Link>
      </article>)}</div>
        : <div className="rounded-2xl border border-dashed px-6 py-14 text-center"><Newspaper className="mx-auto mb-4 size-8 text-muted-foreground" /><h3 className="font-medium">{page > 1 ? "На цій сторінці немає оновлень" : "Перша історія ще попереду"}</h3><p className="mt-2 text-sm text-muted-foreground">{page > 1 ? "Поверніться до попередніх статей." : "Незабаром тут з’являться новини від команди Lumyn."}</p>{admin.data === true && <Button asChild className="mt-5" variant="brand"><Link href="/admin/updates/new">Створити першу статтю</Link></Button>}</div>}
    {!error && (page > 1 || count > UPDATE_PAGE_SIZE) && <nav aria-label="Сторінки оновлень" className="mt-7 flex flex-wrap items-center justify-between gap-3 text-sm">
      {page > 1 ? <Link href={`/updates?page=${page - 1}`} className="hover:underline">← Новіші</Link> : <span />}
      <span className="text-muted-foreground">Сторінка {page}</span>
      {count > page * UPDATE_PAGE_SIZE ? <Link href={`/updates?page=${page + 1}`} className="hover:underline">Попередні →</Link> : <span />}
    </nav>}
  </>
}

import Link from "next/link"
import { Plus, ArrowUpRight, FileText } from "lucide-react"
import { requireAdmin } from "@/lib/admin"
import { Button } from "@/components/ui/button"
import { UPDATE_PAGE_SIZE, updateCategories, updateDate, updatePage } from "@/lib/updates"

export default async function AdminUpdatesPage({ searchParams }: PageProps<"/admin/updates">) {
  const { supabase } = await requireAdmin()
  const sp = await searchParams
  const page = updatePage(sp.page)
  const status = sp.status === "draft" || sp.status === "published" ? sp.status : "all"
  let query = supabase.from("updates").select("id,title,summary,category,status,updated_at", { count: "exact" })
  if (status !== "all") query = query.eq("status", status)
  const { data, count, error } = await query.order("updated_at", { ascending: false }).order("id", { ascending: false }).range((page - 1) * UPDATE_PAGE_SIZE, page * UPDATE_PAGE_SIZE - 1)
  return <>
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div><h1 className="text-2xl font-semibold tracking-tight">Оновлення Lumyn</h1><p className="mt-2 text-sm leading-6 text-muted-foreground">Пишіть про зміни, зберігайте чернетки та публікуйте, коли все готово.</p></div>
      <Button asChild variant="brand"><Link href="/admin/updates/new"><Plus /> Нова стаття</Link></Button>
    </div>
    <Link href="/updates" className="mt-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">Сторінка для читачів <ArrowUpRight className="size-4" /></Link>
    <nav aria-label="Стан статей" className="mt-7 mb-5 flex flex-wrap gap-2">{([['all', 'Усі статті'], ['draft', 'Чернетки'], ['published', 'Опубліковані']] as const).map(([value, label]) => <Link key={value} href={`/admin/updates?status=${value}`} aria-current={status === value ? "page" : undefined} className={`rounded-full px-3 py-1.5 text-sm ${status === value ? "bg-foreground text-background" : "text-muted-foreground hover:bg-muted"}`}>{label}</Link>)}</nav>
    {error ? <p role="alert" className="rounded-xl border p-5 text-sm text-destructive">Не вдалося завантажити статті. Перевірте, чи застосовано міграцію 0029_updates.sql.</p>
      : data?.length ? <div className="space-y-3">{data.map((article) => <Link key={article.id} href={`/admin/updates/${article.id}/edit`} className="block rounded-xl border p-5 transition-colors hover:bg-muted/50">
        <div className="mb-2 flex flex-wrap gap-2 text-xs"><span className={article.status === "published" ? "text-brand" : "text-muted-foreground"}>{article.status === "published" ? "Опубліковано" : "Чернетка"}</span><span className="text-muted-foreground">· {updateCategories[article.category]}</span></div>
        <h2 className="font-semibold wrap-anywhere">{article.title}</h2><p className="mt-2 text-xs text-muted-foreground">Останнє редагування: {updateDate(article.updated_at)}</p>
      </Link>)}</div>
        : <div className="rounded-xl border border-dashed py-12 text-center"><FileText className="mx-auto mb-3 size-7 text-muted-foreground" /><p className="font-medium">{status === "all" ? "Поки немає статей" : status === "draft" ? "Чернеток поки немає" : "Опублікованих статей поки немає"}</p><p className="mt-2 px-4 text-sm text-muted-foreground">Натисніть «Нова стаття», щоб розповісти про оновлення.</p></div>}
    {!error && (page > 1 || (count ?? 0) > UPDATE_PAGE_SIZE) && <nav aria-label="Сторінки статей" className="mt-6 flex items-center justify-between text-sm">{page > 1 ? <Link href={`/admin/updates?status=${status}&page=${page - 1}`}>← Назад</Link> : <span />}<span className="text-muted-foreground">Сторінка {page}</span>{(count ?? 0) > page * UPDATE_PAGE_SIZE ? <Link href={`/admin/updates?status=${status}&page=${page + 1}`}>Далі →</Link> : <span />}</nav>}
  </>
}

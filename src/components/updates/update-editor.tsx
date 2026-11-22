"use client"

import { useEffect, useState, useTransition } from "react"
import Link from "next/link"
import { unstable_isUnrecognizedActionError, useRouter } from "next/navigation"
import { ArrowLeft, Loader2, Save, Send, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { FormattedTextarea } from "@/components/post-text-editor"
import { confirm } from "@/components/ui/confirm-dialog"
import { ArticleComposer } from "./article-composer"
import { deleteUpdate, saveUpdate } from "@/lib/actions/updates"
import { updateCategories, type UpdateArticle, type UpdateCategory, type UpdateStatus } from "@/lib/updates"
import { useDeviceDraft } from "@/hooks/useDeviceDraft"

type ArticleDraft = { title: string; summary: string; content: string; category: UpdateCategory }
function validDraft(value: unknown): value is ArticleDraft {
  if (!value || typeof value !== "object") return false
  const v = value as ArticleDraft
  return typeof v.title === "string" && v.title.length <= 160 && typeof v.summary === "string" && v.summary.length <= 400 && typeof v.content === "string" && v.content.length <= 50000 && Object.hasOwn(updateCategories, v.category)
}

export function UpdateEditor({ article, ownerId }: { article?: UpdateArticle; ownerId: string }) {
  const router = useRouter()
  const [saved, setSaved] = useState(article)
  const [title, setTitle] = useState(article?.title ?? "")
  const [summary, setSummary] = useState(article?.summary ?? "")
  const [content, setContent] = useState(article?.content ?? "")
  const [category, setCategory] = useState<UpdateCategory>(article?.category ?? "improvement")
  const [error, setError] = useState("")
  const [needsReload, setNeedsReload] = useState(false)
  const [pending, startTransition] = useTransition()
  const [uploading, setUploading] = useState(false)
  const draft = useDeviceDraft(ownerId, `update:${article?.id ?? "new"}`, validDraft)
  function change(patch: Partial<ArticleDraft>) {
    const value = { title, summary, content, category, ...patch }
    draft.persist(value, saved?.updated_at ?? null)
    if (patch.title !== undefined) setTitle(patch.title)
    if (patch.summary !== undefined) setSummary(patch.summary)
    if (patch.content !== undefined) setContent(patch.content)
    if (patch.category !== undefined) setCategory(patch.category)
  }
  const dirty = title !== (saved?.title ?? "") || summary !== (saved?.summary ?? "") || content !== (saved?.content ?? "") || category !== (saved?.category ?? "improvement")

  useEffect(() => {
    if ((!dirty || draft.stored === true) && !uploading) return
    const beforeUnload = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = "" }
    window.addEventListener("beforeunload", beforeUnload)
    return () => window.removeEventListener("beforeunload", beforeUnload)
  }, [dirty, draft.stored, uploading])

  function unavailableAction() {
    const stored = draft.persist({ title, summary, content, category }, saved?.updated_at ?? null)
    setNeedsReload(true)
    setError(stored ? "Lumyn оновився, поки редактор був відкритий. Чернетку збережено на цьому пристрої. Оновіть редактор, відновіть текст і повторіть збереження." : "Lumyn оновився, поки редактор був відкритий. Браузер не дозволив зберегти чернетку: скопіюйте текст і поля статті перед оновленням сторінки.")
  }

  function reloadEditor() {
    if (draft.persist({ title, summary, content, category }, saved?.updated_at ?? null)) window.location.reload()
    else setError("Не вдалося зберегти чернетку на пристрої. Скопіюйте текст і поля статті, потім оновіть сторінку вручну.")
  }

  function submit(status: UpdateStatus) {
    if (pending || uploading || !draft.ready || draft.recovery) return
    setError("")
    setNeedsReload(false)
    startTransition(async () => {
      try {
        const result = await saveUpdate({ title, summary, content, category, status }, saved?.id, saved?.updated_at)
        if (!result.ok) { setError(result.error); return }
        setSaved(result.article)
        setTitle(result.article.title)
        setSummary(result.article.summary)
        setContent(result.article.content)
        draft.clearIfUnchanged({ title, summary, content, category })
        toast.success(status === "published" ? "Статтю опубліковано" : "Чернетку збережено")
        if (!saved) router.replace(`/admin/updates/${result.article.id}/edit`)
      } catch (error) {
        if (unstable_isUnrecognizedActionError(error)) { unavailableAction(); return }
        setError("Не вдалося зберегти. Перевірте з’єднання та спробуйте ще раз — ваш текст залишається в редакторі.")
      }
    })
  }

  async function back(event: React.MouseEvent<HTMLAnchorElement>) {
    if (!dirty && !uploading) return
    event.preventDefault()
    if (await confirm({ title: "Вийти з редактора?", description: "У вас є незбережені зміни. Збережіть чернетку, щоб не втратити текст.", confirmText: "Вийти без збереження" })) router.push("/admin/updates")
  }

  async function remove() {
    if (!saved || !await confirm({ title: "Видалити статтю?", description: `«${saved.title}» буде видалено назавжди.`, confirmText: "Видалити", destructive: true })) return
    setError("")
    startTransition(async () => {
      try {
        const result = await deleteUpdate(saved.id, saved.updated_at)
        if (!result.ok) { setError(result.error ?? "Не вдалося видалити статтю."); return }
        toast.success("Статтю видалено")
        draft.clear()
        router.push("/admin/updates")
      } catch (error) {
        if (unstable_isUnrecognizedActionError(error)) { unavailableAction(); return }
        setError("Не вдалося видалити статтю. Спробуйте ще раз.")
      }
    })
  }

  return <>
    <Link href="/admin/updates" onClick={back} className="mb-6 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> До статей</Link>
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3"><h1 className="text-2xl font-semibold tracking-tight">{article ? "Редагування статті" : "Нова стаття"}</h1><span className="rounded-full bg-muted px-3 py-1 text-xs text-muted-foreground">{dirty ? "Є незбережені зміни" : saved?.status === "published" ? "Опубліковано" : saved ? "Чернетку збережено" : "Чернетка"}</span></div>
    {draft.recovery && <div className="mb-5 space-y-2 rounded-lg border bg-muted/30 p-4 text-sm"><p>{draft.recovery.baseline !== (saved?.updated_at ?? null) ? "Є локальна чернетка, але статтю на сервері вже змінено. Перегляньте актуальний текст перед відновленням." : "На цьому пристрої є незбережений текст цієї статті."}</p><div className="flex gap-2"><Button type="button" size="sm" onClick={() => { const value = draft.recovery!.value; change(value); draft.dismiss() }}>Відновити текст</Button><Button type="button" variant="ghost" size="sm" onClick={draft.clear}>Відкинути чернетку</Button></div></div>}
    <form onSubmit={(event) => { event.preventDefault(); submit(saved?.status ?? "draft") }} className="space-y-5">
      <fieldset disabled={pending || uploading || !draft.ready || !!draft.recovery} className="min-w-0 space-y-5 disabled:opacity-70">
        <div className="space-y-2"><label htmlFor="update-title" className="text-sm font-medium">Заголовок <span className="text-muted-foreground">*</span></label><Input id="update-title" value={title} onChange={(e) => change({ title: e.target.value })} maxLength={160} required placeholder="Що нового в Lumyn?" className="h-12 text-base" /></div>
        <div className="space-y-2"><label htmlFor="update-category" className="block text-sm font-medium">Тип оновлення</label><select id="update-category" value={category} onChange={(e) => change({ category: e.target.value as UpdateCategory })} className="h-10 w-full rounded-md border bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring">{Object.entries(updateCategories).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></div>
        <div className="space-y-2"><label htmlFor="update-summary" className="text-sm font-medium">Короткий опис <span className="font-normal text-muted-foreground">· необов’язково</span></label><FormattedTextarea id="update-summary" value={summary} onValueChange={(summary) => change({ summary })} maxLength={400} rows={3} placeholder="Одне-два речення для картки статті" /><p className="text-right text-xs text-muted-foreground">{summary.length}/400</p></div>
        <ArticleComposer content={content} onChange={(content) => change({ content })} title={title} summary={summary} categoryLabel={updateCategories[category]} disabled={pending} onUploadingChange={setUploading} />
      </fieldset>
      {error && <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{error}</p>}
      {needsReload && <Button type="button" variant="outline" disabled={pending} onClick={reloadEditor}>Оновити редактор зі збереженням чернетки</Button>}
      {draft.stored !== null && <p role="status" className="text-xs text-muted-foreground">{draft.stored ? "Текст збережено на цьому пристрої. Для збереження на сервері натисніть «Зберегти»." : "Браузер не дозволив зберегти чернетку. Збережіть текст на сервері перед виходом."}</p>}
      <fieldset disabled={pending || uploading || !draft.ready || !!draft.recovery} className="flex min-w-0 flex-wrap items-center gap-2 border-t pt-5">
        <Button type="submit" variant={saved?.status === "published" ? "brand" : "outline"} disabled={pending || !title.trim()}>{pending ? <Loader2 className="animate-spin" /> : <Save />}{saved?.status === "published" ? "Зберегти зміни" : "Зберегти чернетку"}</Button>
        {saved?.status !== "published" && <Button type="button" variant="brand" onClick={() => submit("published")} disabled={pending || !title.trim() || !content.trim()}><Send /> Опублікувати</Button>}
        {saved?.status === "published" && <Button type="button" variant="outline" disabled={pending} onClick={async () => { if (await confirm({ title: "Зняти з публікації?", description: "Стаття стане чернеткою. Читачі більше не бачитимуть її, доки ви не опублікуєте її знову.", confirmText: "Зняти з публікації" })) submit("draft") }}>У чернетки</Button>}
        {saved?.status === "published" && <Button asChild variant="ghost" size="sm"><Link href={`/updates/${saved.id}`} target="_blank" rel="noopener noreferrer">Відкрити статтю</Link></Button>}
        {saved && <Button type="button" variant="ghost" size="sm" className="ml-auto text-destructive hover:text-destructive" disabled={pending} onClick={remove}><Trash2 /> Видалити</Button>}
      </fieldset>
      <p className="text-xs leading-5 text-muted-foreground">Чернетки бачать лише адміністратори. Після публікації стаття з’явиться в розділі «Оновлення» для всіх читачів.</p>
    </form>
  </>
}

import Link from "next/link"
import { Suspense } from "react"
import { notFound, redirect } from "next/navigation"
import { connection } from "next/server"
import { getSupabaseServerClient } from "@/lib/supabase/server"
import { getPostWithReplies } from "@/lib/queries"
import { validPublicationDraft, publicationError } from "@/lib/publication-drafts"
import { DRAFTS_PATH, postDraftContext } from "@/lib/publication-device-drafts"
import { Composer } from "@/components/feed/composer"

export const metadata = { title: "Редагування чернетки" }
type Props = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }
async function Editor({ params, searchParams }: Props) {
  await connection()
  const { id } = await params, search = await searchParams
  const client = await getSupabaseServerClient()
  const owner = client ? (await client.auth.getClaims()).data?.claims?.sub : null
  if (client && !owner) redirect("/login")
  let editor: React.ReactNode
  if (id === "local") {
    const scope = typeof search.scope === "string" ? search.scope : ""
    const context = postDraftContext(scope)
    if (!context) notFound()
    const [quoted, parent] = await Promise.all([context.quoteId ? getPostWithReplies(context.quoteId) : null, context.replyTo ? getPostWithReplies(context.replyTo) : null])
    if (context.quoteId && !quoted || context.replyTo && !parent) editor = <p className="p-4 text-sm">Початковий допис більше недоступний. Локальну чернетку збережено на пристрої.</p>
    else editor = <Composer key={scope} deviceScope={scope} compact communityId={context.communityId} replyTo={context.replyTo} quote={quoted?.post ?? null} />
  } else {
    if (!/^[a-f0-9-]{36}$/i.test(id) || !client || !owner) notFound()
    const result = await client.from("publication_drafts").select("*").eq("id", id).eq("author_id", owner).maybeSingle()
    if (result.error) return <p className="p-5">Не вдалося завантажити чернетку. Спробуйте оновити сторінку.</p>
    if (!validPublicationDraft(result.data)) notFound()
    const row = result.data
    editor = row.status === "published" ? <p className="p-4 text-sm">{row.post_id ? <Link href={`/post/${row.post_id}`} className="underline">Допис уже опубліковано — переглянути</Link> : "Опублікований допис видалено"}</p> : <>
      {row.status === "scheduled" && <p className="px-4 text-sm text-muted-foreground">Заплановано: {new Date(row.publish_at!).toLocaleString("uk-UA", { timeZone: row.timezone })} ({row.timezone}). Зміни набудуть чинності після збереження.</p>}
      {row.status === "failed" && <p role="status" className="px-4 text-sm text-destructive">{publicationError(row.error_code)}</p>}
      <Composer key={`${row.id}:${row.revision}`} storedDraft={row} compact />
    </>
  }
  return <div className="mx-auto max-w-3xl space-y-5 py-5"><header className="space-y-4 px-4"><Link href={DRAFTS_PATH} className="text-sm text-muted-foreground hover:text-foreground">← До чернеток</Link><h1 className="text-xl font-semibold">Редагування допису</h1></header>{editor}</div>
}
export default function DraftEditorPage(props: Props) { return <Suspense fallback={<p className="p-5" aria-busy="true">Відкриваємо чернетку…</p>}><Editor {...props} /></Suspense> }

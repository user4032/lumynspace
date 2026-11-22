import { Suspense } from "react"
import { redirect } from "next/navigation"
import { connection } from "next/server"
import { getSupabaseServerClient } from "@/lib/supabase/server"
import { currentUser } from "@/lib/mock-data"
import { validPublicationDraft } from "@/lib/publication-drafts"
import { DraftsCenter } from "@/components/publications/drafts-center"

export const metadata = { title: "Чернетки й публікації" }
type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }
async function Drafts({ searchParams }: Props) {
  await connection()
  const search = await searchParams
  const tab = search.view === "scheduled" ? "scheduled" : search.view === "published" ? "published" : "drafts"
  const client = await getSupabaseServerClient()
  const owner = client ? (await client.auth.getClaims()).data?.claims?.sub : currentUser.id
  if (!owner) redirect("/login")
  if (!client) return <DraftsCenter key={owner} owner={owner} rows={[]} tab={tab} next={null} error={false} />
  const query = client.from("publication_drafts").select("*").eq("author_id", owner).in("status", tab === "drafts" ? ["draft", "failed"] : [tab === "published" ? "published" : "scheduled"]).order("updated_at", { ascending: false }).order("id", { ascending: false }).limit(26)
  if (typeof search.before === "string") {
    const [time, id] = search.before.split("|")
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/.test(time) && Number.isFinite(Date.parse(time)) && /^[a-f0-9-]{36}$/i.test(id ?? "")) query.or(`updated_at.lt.${time},and(updated_at.eq.${time},id.lt.${id})`)
  }
  const result = await query
  const rows = ((result.data ?? []) as unknown[]).filter(validPublicationDraft).slice(0, 25)
  const last = rows.at(-1)
  return <DraftsCenter key={owner} owner={owner} rows={rows} tab={tab} next={result.data && result.data.length > 25 && last ? `${last.updated_at}|${last.id}` : null} error={!!result.error} />
}
export default function DraftsPage(props: Props) {
  return <Suspense fallback={<p className="p-5" aria-busy="true">Завантажуємо чернетки…</p>}><Drafts {...props} /></Suspense>
}

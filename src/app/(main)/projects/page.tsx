import Link from "next/link"
import { Suspense } from "react"
import { getSupabaseServerClient } from "@/lib/supabase/server"
import { Button } from "@/components/ui/button"
import { RichText } from "@/components/feed/rich-text"
import { ProjectControls } from "@/components/projects/project-controls"

export const metadata={ title:"Проєкти" }

async function Projects({ searchParams }: { searchParams:Promise<Record<string,string|string[]|undefined>> }) {
  const search=await searchParams
  const view=search.view==="mine" ? "mine" : search.view==="all" ? "all" : "following"
  const before=typeof search.before==="string" && Number.isFinite(Date.parse(search.before)) ? search.before : undefined
  const client=await getSupabaseServerClient()
  if (!client) return <p className="p-5">Проєкти доступні після входу в Lumyn.</p>
  const auth=await client.auth.getClaims()
  const me=auth.data?.claims?.sub
  if (!me) return null
  const [follows,collaborations]=await Promise.all([
    client.from("project_follows").select("project_id").eq("user_id",me).limit(1000),
    client.from("project_collaborators").select("project_id,accepted").eq("user_id",me).limit(1000),
  ])
  const followIds=(follows.data ?? []).map(row=>row.project_id)
  const collaborationIds=(collaborations.data ?? []).map(row=>row.project_id)
  const query=client.from("projects").select("*").order("created_at",{ascending:false}).limit(21)
  if (view==="following") query.in("id",followIds.length ? followIds : ["00000000-0000-0000-0000-000000000000"])
  if (view==="mine") query.or(`owner_id.eq.${me}${collaborationIds.length ? `,id.in.(${collaborationIds.join(",")})` : ""}`)
  if (before) query.lt("created_at",before)
  const result=await query
  if (result.error || follows.error || collaborations.error) return <p className="p-5">Не вдалося завантажити проєкти. <Link href="/projects" className="underline">Спробувати ще раз</Link></p>
  const invited=(collaborations.data ?? []).filter(row=>!row.accepted).map(row=>row.project_id)
  const invitations=invited.length ? await client.from("projects").select("id,title").in("id",invited) : {data:[]}
  const projects=(result.data ?? []).slice(0,20)
  return <div className="mx-auto max-w-3xl space-y-6 p-5">
    <header className="flex flex-wrap items-start justify-between gap-3"><div><h1 className="text-2xl font-semibold">Проєкти</h1><p className="mt-2 text-sm text-muted-foreground">Стежте за роботою, діліться поступом і допомагайте одне одному. У власному темпі.</p></div><Button asChild><Link href="/projects/new">Створити проєкт</Link></Button></header>
    {!!invitations.data?.length && <section className="space-y-3 rounded-xl border p-4"><h2 className="font-medium">Вас запрошують у співавтори</h2>{invitations.data.map(project=><div key={project.id}><Link className="text-sm underline" href={`/projects/${project.id}`}>{project.title}</Link></div>)}</section>}
    <nav aria-label="Добірка проєктів" className="flex flex-wrap gap-2">{[["following","Стежу"],["mine","Мої та спільні"],["all","Знайти проєкти"]].map(([key,label])=><Button key={key} asChild variant={view===key ? "default" : "outline"} size="sm"><Link href={`/projects?view=${key}`} aria-current={view===key ? "page" : undefined}>{label}</Link></Button>)}</nav>
    {!projects.length && <div className="rounded-xl border p-6 text-sm text-muted-foreground">Тут поки немає проєктів. Можна створити свій або знайти проєкт, за яким хочеться стежити.</div>}
    {projects.map(project=><article key={project.id} data-surface-reveal className="lumyn-content-card space-y-3 rounded-2xl p-5"><Link href={`/projects/${project.id}`} className="text-lg font-medium hover:underline">{project.title}</Link><p className="line-clamp-3 whitespace-pre-wrap text-sm text-muted-foreground"><RichText text={project.description}/></p><ProjectControls id={project.id} following={followIds.includes(project.id)} owner={false} invited={false}/></article>)}
    {(result.data?.length ?? 0)>20 && <Button asChild variant="outline"><Link href={`/projects?view=${view}&before=${encodeURIComponent(projects.at(-1)!.created_at)}`}>Старіші проєкти</Link></Button>}
  </div>
}
export default function ProjectsPage(props:{ searchParams:Promise<Record<string,string|string[]|undefined>> }) {
  return <Suspense fallback={<p className="p-5" aria-busy="true">Завантажуємо проєкти…</p>}><Projects {...props}/></Suspense>
}

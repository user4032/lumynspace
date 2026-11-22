import Link from "next/link"
import { Suspense } from "react"
import { notFound } from "next/navigation"
import { getSupabaseServerClient } from "@/lib/supabase/server"
import { resolveFeedRows } from "@/lib/feed-map"
import { ProjectForm,ProjectControls,ProjectAuthors,ProjectUpdateForm } from "@/components/projects/project-controls"
import { PostCard } from "@/components/feed/post-card"
import { RichText } from "@/components/feed/rich-text"
import { Button } from "@/components/ui/button"
export const metadata={ title:"Проєкт" }

async function Project({ params,searchParams }: { params:Promise<{id:string}>;searchParams:Promise<Record<string,string|string[]|undefined>> }) {
  const {id}=await params
  if (!/^[a-f0-9-]{36}$/i.test(id)) notFound()
  const search=await searchParams
  const before=typeof search.before==="string" && Number.isFinite(Date.parse(search.before)) ? search.before : undefined
  const client=await getSupabaseServerClient()
  if (!client) return null
  const [projectRes,auth]=await Promise.all([client.from("projects").select("*").eq("id",id).maybeSingle(),client.auth.getClaims()])
  if (projectRes.error) return <p className="p-5">Не вдалося завантажити проєкт. Спробуйте оновити сторінку.</p>
  const project=projectRes.data
  if (!project) notFound()
  const me=auth.data?.claims?.sub ?? ""
  const updateQuery=client.from("project_updates").select("post_id,created_at").eq("project_id",id).order("created_at",{ascending:false}).limit(21)
  if (before) updateQuery.lt("created_at",before)
  const [collabs,following,editable,updates]=await Promise.all([
    client.from("project_collaborators").select("user_id,accepted").eq("project_id",id),
    client.from("project_follows").select("project_id").eq("project_id",id).eq("user_id",me).maybeSingle(),
    client.rpc("can_edit_project",{p_project:id}),updateQuery,
  ])
  const owner=project.owner_id===me
  const members=collabs.data ?? []
  const authorIds=[project.owner_id,...members.map(row=>row.user_id)]
  const profiles=await client.from("profiles").select("id,username,display_name").in("id",authorIds)
  const profileById=new Map((profiles.data ?? []).map(row=>[row.id,row]))
  const ids=(updates.data ?? []).slice(0,20).map(row=>row.post_id)
  const posts=ids.length ? await client.from("feed_posts").select("*").in("id",ids) : {data:[],error:null}
  const mapped=await resolveFeedRows(client,posts.data ?? [])
  const byId=new Map(mapped.map(post=>[post.id,post]))
  const failed=collabs.error || following.error || editable.error || updates.error || posts.error || profiles.error
  return <div className="mx-auto max-w-3xl space-y-6 p-5">
    <Link href="/projects" className="text-sm text-muted-foreground hover:underline">← Проєкти</Link>
    <header className="space-y-4"><h1 className="text-3xl font-semibold break-words">{project.title}</h1><p className="whitespace-pre-wrap text-sm leading-relaxed"><RichText text={project.description}/></p>
      <div className="flex flex-wrap gap-3 text-sm">{[project.owner_id,...members.filter(row=>row.accepted).map(row=>row.user_id)].map(userId=>{const person=profileById.get(userId);return person ? <Link key={userId} className="text-muted-foreground hover:underline" href={`/${person.username}`}>{person.display_name || `@${person.username}`}</Link> : null})}</div>
      <div className="flex flex-wrap gap-3 text-sm">{project.demo_url && <a href={project.demo_url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">Відкрити демо ↗</a>}{project.repository_url && <a href={project.repository_url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">Репозиторій ↗</a>}</div>
      <ProjectControls id={id} following={!!following.data} owner={owner} invited={members.some(row=>row.user_id===me && !row.accepted)}/>
    </header>
    {editable.data && <details id="project-editor" open={search.edit === "1"} className="rounded-xl border p-4"><summary className="cursor-pointer font-medium">Редагувати проєкт</summary><div className="mt-4"><ProjectForm owner={me} project={project}/></div></details>}
    {owner && <details className="rounded-xl border p-4"><summary className="cursor-pointer font-medium">Співавтори</summary><div className="mt-4"><ProjectAuthors id={id} authors={members.map(row=>({id:row.user_id,username:profileById.get(row.user_id)?.username ?? "користувач",accepted:row.accepted}))}/></div></details>}
    {editable.data && <ProjectUpdateForm id={id} owner={me}/>}
    <section aria-label="Журнал оновлень" className="space-y-3"><h2 className="text-lg font-semibold">Журнал оновлень</h2>
      {failed ? <p className="text-sm text-muted-foreground">Частину даних не вдалося завантажити. Оновіть сторінку.</p> : !ids.length ? <p className="text-sm text-muted-foreground">Оновлень поки немає. Тут збережеться історія роботи у вашому темпі.</p> : ids.map(postId=>byId.has(postId) ? <PostCard key={postId} post={byId.get(postId)!}/> : null)}
      {(updates.data?.length ?? 0)>20 && <Button asChild variant="outline"><Link href={`/projects/${id}?before=${encodeURIComponent(updates.data![19].created_at)}`}>Старіші оновлення</Link></Button>}
    </section>
  </div>
}
export default function ProjectPage(props:{ params:Promise<{id:string}>;searchParams:Promise<Record<string,string|string[]|undefined>> }) { return <Suspense fallback={<p className="p-5" aria-busy="true">Завантажуємо проєкт…</p>}><Project {...props}/></Suspense> }

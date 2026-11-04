import { Suspense } from "react"
import { getSupabaseServerClient } from "@/lib/supabase/server"
import { ProjectForm } from "@/components/projects/project-controls"
export const metadata={ title:"Новий проєкт" }
async function NewProject() {
  const client=await getSupabaseServerClient()
  const auth=client ? await client.auth.getClaims() : null
  const me=auth?.data?.claims?.sub
  return <div className="mx-auto max-w-2xl space-y-6 p-5"><h1 className="text-2xl font-semibold">Новий проєкт</h1>{me ? <ProjectForm owner={me}/> : <p>Увійдіть, щоб створити проєкт.</p>}</div>
}
export default function NewProjectPage() { return <Suspense fallback={<p className="p-5">Завантажуємо…</p>}><NewProject/></Suspense> }

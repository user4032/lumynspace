"use server"

import { revalidatePath } from "next/cache"
import { getSupabaseServerClient } from "@/lib/supabase/server"
import { BUILD_KINDS,projectInput,type BuildKind,type BuilderProject } from "@/lib/builders"
import type { ActionResult } from "./posts"

async function session() {
  const client = await getSupabaseServerClient()
  const auth = client ? await client.auth.getClaims() : null
  return { client,me:auth?.data?.claims?.sub }
}
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function saveProject(id:string,input:Pick<BuilderProject,"title"|"description"|"demo_url"|"repository_url">,create=false):Promise<ActionResult<{ id:string }>> {
  let patch: ReturnType<typeof projectInput>
  try { patch=projectInput(input) } catch(e) { return { ok:false,error:(e as Error).message } }
  if (!UUID.test(id)) return { ok:false,error:"Некоректний проєкт" }
  const { client,me }=await session()
  if (!client || !me) return { ok:false,error:"Увійдіть, щоб зберігати проєкти" }
  const result=create
    ? await client.from("projects").insert({ ...patch,id,owner_id:me }).select("id").single()
    : await client.from("projects").update({ ...patch,updated_at:new Date().toISOString() }).eq("id",id).select("id").single()
  if (create && result.error?.code==="23505") {
    const previous=await client.from("projects").select("*").eq("id",id).eq("owner_id",me).maybeSingle()
    if (previous.data && Object.entries(patch).every(([key,value])=>previous.data![key as keyof typeof previous.data]===value)) return { ok:true,data:{ id } }
  }
  if (result.error) return { ok:false,error:"Не вдалося зберегти проєкт. Текст залишається у формі." }
  revalidatePath("/projects"); revalidatePath(`/projects/${id}`)
  return { ok:true,data:{ id } }
}

export async function followProject(id:string,on:boolean):Promise<ActionResult> {
  const { client,me }=await session()
  if (!client || !me || !UUID.test(id)) return { ok:false,error:"Увійдіть в акаунт" }
  const result=on ? await client.from("project_follows").upsert({ project_id:id,user_id:me },{ignoreDuplicates:true}) : await client.from("project_follows").delete().eq("project_id",id).eq("user_id",me)
  if (result.error) return { ok:false,error:"Не вдалося змінити підписку" }
  revalidatePath("/projects"); revalidatePath(`/projects/${id}`)
  return { ok:true }
}

export async function inviteProjectAuthor(id:string,username:string):Promise<ActionResult> {
  if (typeof username!=="string") return {ok:false,error:"Перевірте нік користувача"}
  const { client,me }=await session()
  if (!client || !me || !UUID.test(id)) return { ok:false,error:"Увійдіть в акаунт" }
  const handle=username.trim().replace(/^@/,"").toLowerCase()
  if (!/^[a-z0-9_]{3,24}$/.test(handle)) return { ok:false,error:"Перевірте нік користувача" }
  const person=await client.from("profiles").select("id").eq("username",handle).maybeSingle()
  if (!person.data) return { ok:false,error:"Користувача не знайдено" }
  const result=await client.from("project_collaborators").insert({ project_id:id,user_id:person.data.id,accepted:false })
  if (result.error) return { ok:false,error:result.error.code==="23505" ? "Запрошення вже є" : "Запросити автора може власник проєкту" }
  revalidatePath(`/projects/${id}`)
  return { ok:true }
}

export async function projectInvitation(id:string,accept:boolean):Promise<ActionResult> {
  const { client,me }=await session()
  if (!client || !me || !UUID.test(id)) return { ok:false,error:"Увійдіть в акаунт" }
  const result=accept ? await client.from("project_collaborators").update({ accepted:true }).eq("project_id",id).eq("user_id",me).select("user_id").single() : await client.from("project_collaborators").delete().eq("project_id",id).eq("user_id",me)
  if (result.error) return { ok:false,error:"Не вдалося оновити запрошення" }
  revalidatePath("/projects"); revalidatePath(`/projects/${id}`)
  return { ok:true }
}

export async function removeProjectAuthor(id:string,userId:string):Promise<ActionResult> {
  const { client,me }=await session()
  if (!client || !me || !UUID.test(id) || !UUID.test(userId)) return { ok:false,error:"Увійдіть в акаунт" }
  const result=await client.from("project_collaborators").delete().eq("project_id",id).eq("user_id",userId)
  if (result.error) return { ok:false,error:"Не вдалося видалити автора" }
  revalidatePath(`/projects/${id}`)
  return { ok:true }
}

export async function deleteProject(id:string):Promise<ActionResult> {
  const { client,me }=await session()
  if (!client || !me || !UUID.test(id)) return { ok:false,error:"Увійдіть в акаунт" }
  const result=await client.from("projects").delete().eq("id",id).eq("owner_id",me).select("id").single()
  if (result.error) return { ok:false,error:"Видалити проєкт може власник" }
  revalidatePath("/projects")
  return { ok:true }
}

export async function publishProjectUpdate(id:string,requestId:string,content:string,kind:BuildKind,question:string):Promise<ActionResult<{ id:string }>> {
  if (typeof content!=="string" || typeof question!=="string") return {ok:false,error:"Перевірте текст і запитання"}
  if (!UUID.test(id) || !UUID.test(requestId) || !Object.hasOwn(BUILD_KINDS,kind) || !content.trim() || content.trim().length>2000 || question.length>500) return { ok:false,error:"Перевірте текст і запитання" }
  const { client,me }=await session()
  if (!client || !me) return { ok:false,error:"Увійдіть в акаунт" }
  const result=await client.rpc("publish_project_update",{ p_project:id,p_request:requestId,p_content:content.trim(),p_kind:kind,p_question:question.trim() })
  if (result.error) return { ok:false,error:"Не вдалося опублікувати оновлення. Текст залишається у формі. Для приватного проєкту публікує власник." }
  revalidatePath(`/projects/${id}`)
  return { ok:true,data:{ id:result.data } }
}

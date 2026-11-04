"use client"

import Link from "next/link"
import { useLayoutEffect, useRef, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { confirm } from "@/components/ui/confirm-dialog"
import { BUILD_KINDS,type BuildKind,type BuilderProject } from "@/lib/builders"
import { saveProject,followProject,inviteProjectAuthor,projectInvitation,removeProjectAuthor,deleteProject,publishProjectUpdate } from "@/lib/actions/projects"
import { useDeviceDraft } from "@/hooks/useDeviceDraft"
import { ChoiceMenu } from "@/components/ui/choice-menu"
import { PostTextEditor } from "@/components/post-text-editor"
import type { ActionResult } from "@/lib/actions/posts"

const field = "mt-1 block w-full rounded-lg border bg-background px-3 py-2 text-sm outline-none focus:border-ring"
type ProjectFields = Pick<BuilderProject,"title"|"description"|"demo_url"|"repository_url">
const empty:ProjectFields={ title:"",description:"",demo_url:"",repository_url:"" }
const validProjectDraft=(v:unknown):v is ProjectFields => !!v && typeof v==="object" && Object.keys(empty).every(key=>typeof (v as Record<string,unknown>)[key]==="string")

export function ProjectForm({ owner,project }: { owner:string;project?:BuilderProject }) {
  const initial=project ?? empty
  const [value,setValue]=useState<ProjectFields>(initial)
  const [pending,start]=useTransition()
  const request=useRef<string|null>(null)
  const router=useRouter()
  const draft=useDeviceDraft(owner,`project:${project?.id ?? "new"}`,validProjectDraft)
  const dirty=Object.keys(empty).some(key=>value[key as keyof ProjectFields]!==initial[key as keyof ProjectFields])
  useLayoutEffect(()=>{
    if (dirty && draft.ready && !draft.recovery) draft.persist(value,project?.updated_at ?? null)
    // Persist only committed user edits; restoration always needs an explicit choice.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[value,dirty,draft.ready,draft.recovery])
  const patch=(key:keyof ProjectFields,next:string)=>setValue(current=>({ ...current,[key]:next }))
  return <form className="space-y-4" onSubmit={e=>{
    e.preventDefault()
    start(async()=>{
      request.current ??= crypto.randomUUID()
      const saved=await saveProject(project?.id ?? request.current,value,!project)
      if (!saved.ok) { toast.error(saved.error); return }
      draft.clearIfUnchanged(value); toast.success("Проєкт збережено")
      router.push(`/projects/${saved.data!.id}`); router.refresh()
    })
  }}>
    {draft.recovery && <div className="rounded-lg border bg-muted/50 p-3 text-sm">
      Є локальна чернетка на цьому пристрої. {project && draft.recovery.baseline!==project.updated_at && "На сервері проєкт уже змінювався — перевірте текст перед збереженням."}
      <div className="mt-2 flex gap-2"><Button type="button" size="sm" variant="outline" onClick={()=>{ setValue(draft.recovery!.value);draft.dismiss() }}>Відновити</Button><Button type="button" size="sm" variant="ghost" onClick={draft.dismiss}>Відхилити</Button></div>
    </div>}
    <fieldset disabled={pending} className="space-y-4">
      <label className="block text-sm">Назва<input required maxLength={100} value={value.title} onChange={e=>patch("title",e.target.value)} className={field}/></label>
      <label className="block text-sm">Що створюєте й для кого<PostTextEditor rows={4} maxLength={3000} value={value.description} onValueChange={text=>patch("description",text)} className={field}/></label>
      <label className="block text-sm">Демо · необов’язково<input type="url" placeholder="https://…" maxLength={500} value={value.demo_url} onChange={e=>patch("demo_url",e.target.value)} className={field}/></label>
      <label className="block text-sm">Репозиторій · необов’язково<input type="url" placeholder="https://…" maxLength={500} value={value.repository_url} onChange={e=>patch("repository_url",e.target.value)} className={field}/></label>
      <p className="text-xs text-muted-foreground">Сторінку бачать користувачі Lumyn. Для приватного профілю — ваші схвалені читачі та запрошені автори.</p>
      <Button type="submit" disabled={!draft.ready || !!draft.recovery}>{pending ? "Зберігаємо…" : "Зберегти проєкт"}</Button>
    </fieldset>
  </form>
}

export function ProjectControls({ id,following,owner,invited }: { id:string;following:boolean;owner:boolean;invited:boolean }) {
  const [pending,start]=useTransition()
  const router=useRouter()
  const run=(work:()=>Promise<ActionResult>)=>start(async()=>{ const result=await work();if (!result.ok) toast.error(result.error);else router.refresh() })
  return <div className="flex flex-wrap gap-2">
    <Button variant={following ? "outline" : "default"} disabled={pending} onClick={()=>run(()=>followProject(id,!following))}>{following ? "Відписатися від проєкту" : "Стежити за проєктом"}</Button>
    {invited && <><Button disabled={pending} onClick={()=>run(()=>projectInvitation(id,true))}>Прийняти запрошення автора</Button><Button variant="ghost" disabled={pending} onClick={()=>run(()=>projectInvitation(id,false))}>Відхилити</Button></>}
    {owner && <Button variant="ghost" disabled={pending} onClick={()=>start(async()=>{
      if (!(await confirm({ title:"Видалити сторінку проєкту?",description:"Дописи залишаться у профілях авторів. Сторінка проєкту, підписки та запрошення будуть видалені.",confirmText:"Видалити",cancelText:"Скасувати",destructive:true }))) return
      const result=await deleteProject(id)
      if (!result.ok) toast.error(result.error);else { router.push("/projects");router.refresh() }
    })}>Видалити проєкт</Button>}
  </div>
}

export function ProjectAuthors({ id,authors }: { id:string;authors:{ id:string;username:string;accepted:boolean }[] }) {
  const [username,setUsername]=useState("")
  const [pending,start]=useTransition()
  const router=useRouter()
  return <div className="space-y-3">
    <p className="text-sm text-muted-foreground">Запрошений автор сам погоджується на участь, після чого може редагувати сторінку та публікувати оновлення.</p>
    {authors.map(person=><div key={person.id} className="flex items-center justify-between gap-2 text-sm">
      <span>@{person.username} · {person.accepted ? "співавтор" : "очікує згоди"}</span>
      <Button variant="ghost" size="sm" disabled={pending} onClick={()=>start(async()=>{ const result=await removeProjectAuthor(id,person.id);if (!result.ok) toast.error(result.error);else router.refresh() })}>Прибрати</Button>
    </div>)}
    <form className="flex items-end gap-2" onSubmit={e=>{ e.preventDefault();start(async()=>{const result=await inviteProjectAuthor(id,username);if (!result.ok) toast.error(result.error);else {setUsername("");toast.success("Запрошення доступне автору в розділі «Проєкти»");router.refresh()} }) }}>
      <label className="min-w-0 flex-1 text-sm">Нік співавтора<input className={field} placeholder="@username" value={username} maxLength={25} disabled={pending} onChange={e=>setUsername(e.target.value)}/></label>
      <Button disabled={pending || !username.trim()}>Запросити</Button>
    </form>
  </div>
}

type UpdateDraft={ content:string;question:string;kind:BuildKind;requestId?:string }
const validUpdateDraft=(v:unknown):v is UpdateDraft=>!!v && typeof v==="object" && typeof (v as UpdateDraft).content==="string" && typeof (v as UpdateDraft).question==="string" && Object.hasOwn(BUILD_KINDS,(v as UpdateDraft).kind)
export function ProjectUpdateForm({ id,owner }: { id:string;owner:string }) {
  const [value,setValue]=useState<UpdateDraft>({ content:"",question:"",kind:"progress" })
  const [pending,start]=useTransition()
  const request=useRef<{ fingerprint:string;id:string }|null>(null)
  const router=useRouter()
  const draft=useDeviceDraft(owner,`project-update:${id}`,validUpdateDraft)
  useLayoutEffect(()=>{
    if (draft.ready && !draft.recovery && (value.content || value.question)) draft.persist(value,null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[value,draft.ready,draft.recovery])
  return <form className="space-y-3 rounded-xl border p-4" onSubmit={e=>{ e.preventDefault();start(async()=>{
    const fingerprint=JSON.stringify([value.content.trim(),value.kind,value.question.trim()])
    if (request.current?.fingerprint!==fingerprint) request.current={ fingerprint,id:value.requestId ?? crypto.randomUUID() }
    const sent={ ...value,requestId:request.current.id }
    draft.persist(sent,null)
    const result=await publishProjectUpdate(id,request.current.id,value.content,value.kind,value.question)
    if (!result.ok) {setValue(sent);toast.error(result.error);return}
    draft.clearIfUnchanged(sent);setValue({content:"",question:"",kind:"progress"});request.current=null
    toast.success("Оновлення опубліковано");router.refresh()
  }) }}>
    <h2 className="font-medium">Оновлення проєкту</h2>
    {draft.recovery && <div className="rounded-lg bg-muted p-3 text-sm">Є чернетка оновлення. <Button type="button" variant="outline" size="sm" onClick={()=>{setValue(draft.recovery!.value);draft.dismiss()}}>Відновити</Button> <Button type="button" variant="ghost" size="sm" onClick={draft.dismiss}>Відхилити</Button></div>}
    <fieldset disabled={pending} className="space-y-3">
      <div className="space-y-1 text-sm"><p>Формат</p><ChoiceMenu label="Формат оновлення проєкту" value={value.kind} disabled={pending} options={Object.entries(BUILD_KINDS).map(([value,label])=>({value,label}))} onValueChange={kind=>setValue(current=>({...current,kind:kind as BuildKind,requestId:undefined}))}/></div>
      <label className="block text-sm">Що змінилося<PostTextEditor className={field} rows={4} required maxLength={2000} value={value.content} onValueChange={content=>setValue(current=>({...current,content,requestId:undefined}))}/></label>
      <label className="block text-sm">Запитання до читачів · необов’язково<PostTextEditor className={field} rows={2} maxLength={500} placeholder="Що саме перевірити? Для кого зроблено? Яка відповідь допоможе вам далі?" value={value.question} onValueChange={question=>setValue(current=>({...current,question,requestId:undefined}))}/></label>
      <p className="text-xs text-muted-foreground">Постійний допис у вашому профілі та журналі проєкту. Для приватного проєкту публікує власник.</p>
      <Button disabled={!draft.ready || !!draft.recovery || !value.content.trim()}>{pending ? "Публікуємо…" : "Опублікувати оновлення"}</Button>
    </fieldset>
    <Link href="/guidelines" className="text-xs text-muted-foreground underline underline-offset-4">Давайте конкретний і доброзичливий фідбек</Link>
  </form>
}

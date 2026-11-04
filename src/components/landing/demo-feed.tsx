"use client"

import { useState } from "react"
import Link from "next/link"
import { ArrowLeft, Sparkles, SlidersHorizontal } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Logo } from "@/components/logo"

const examples = [
  { id:"design", name:"Олена", handle:"olena", text:"Зібрала токени кольорів — інтерфейс одразу став спокійнішим.", lights:12, friend:true },
  { id:"code", name:"Максим", handle:"maksym_dev", text:"Невеликий крок сьогодні: нарешті довів свій pet-проєкт до першої робочої версії.", lights:24, friend:true },
  { id:"photo", name:"Софія", handle:"sofia", text:"Сьогодні вийшла погуляти без навушників. Місто звучить краще, ніж я пам’ятала.", lights:7, friend:false },
]
export function DemoFeed() {
  const [mix,setMix]=useState(50)
  const [lit,setLit]=useState<string[]>([])
  return <div className="min-h-dvh"><header className="border-b"><div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-4"><Link href="/welcome"><Logo /></Link><Button asChild size="sm" variant="brand"><Link href="/login">Увійти або зареєструватися</Link></Button></div></header><main className="mx-auto max-w-2xl space-y-5 px-4 py-8">
    <Link href="/welcome" className="inline-flex items-center gap-2 text-sm text-muted-foreground"><ArrowLeft className="size-4" /> Про Lumyn</Link><div><span className="rounded-full border px-3 py-1 text-xs text-muted-foreground">Демо · без входу</span><h1 className="mt-4 text-3xl font-semibold tracking-tight">Спробуйте тиху стрічку.</h1><p className="mt-3 text-sm leading-6 text-muted-foreground">Це приклади дописів. Світло й налаштування змінюються лише на цій сторінці та не впливають на справжні акаунти.</p></div>
    <section className="rounded-2xl border bg-card p-5"><label htmlFor="demo-mix" className="flex items-center gap-2 text-sm font-medium"><SlidersHorizontal className="size-4" /> Керування стрічкою</label><input id="demo-mix" type="range" min={0} max={100} value={mix} onChange={(e)=>setMix(Number(e.target.value))} className="mt-5 w-full accent-brand" /><div className="mt-2 flex justify-between text-xs text-muted-foreground"><span>Знайоме коло</span><span>Нові автори</span></div></section>
    <div className="space-y-3">{examples.filter((post)=>mix>20 || post.friend).sort((a,b)=>mix>70?Number(a.friend)-Number(b.friend):Number(b.friend)-Number(a.friend)).map((post)=><article key={post.id} className="rounded-2xl border bg-card p-5"><div className="flex items-center justify-between gap-3"><div><h2 className="text-sm font-medium">{post.name}</h2><p className="text-xs text-muted-foreground">@{post.handle} · приклад</p></div><span className="text-xs text-muted-foreground">{lit.includes(post.id)&&post.lights+1>=25?"Назавжди":"Ще 24 год"}</span></div><p className="mt-4 text-[15px] leading-7">{post.text}</p><button type="button" aria-label={`Дати світло: ${post.name}`} aria-pressed={lit.includes(post.id)} onClick={()=>setLit((list)=>list.includes(post.id)?list.filter((id)=>id!==post.id):[...list,post.id])} className={`mt-4 inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-sm ${lit.includes(post.id)?"bg-brand/15 text-brand":"text-muted-foreground hover:bg-muted"}`}><Sparkles className="size-4" /> {post.lights+Number(lit.includes(post.id))}</button></article>)}</div>
    <div className="rounded-2xl border border-dashed p-6 text-center"><h2 className="font-medium">Знайдіть своє коло в Lumyn</h2><p className="mt-2 text-sm text-muted-foreground">Для справжніх дописів, спільнот і повідомлень потрібен акаунт.</p><Button asChild variant="brand" className="mt-4"><Link href="/login">Приєднатися</Link></Button></div>
  </main></div>
}

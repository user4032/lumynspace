"use client"

import { useCallback, useEffect, useState } from "react"
import { ChevronDown, Loader2, LogOut, Monitor, RefreshCw, ShieldCheck, Smartphone, Tablet, Tv } from "lucide-react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { confirm } from "@/components/ui/confirm-dialog"
import { listDeviceSessions, endDeviceSession } from "@/lib/actions/device-sessions"
import { describeDevice, type DeviceSession } from "@/lib/device-sessions"
import { isMockMode } from "@/lib/env"
import { getSupabaseBrowserClient } from "@/lib/supabase/client"
import { clearPrivateMediaCache } from "@/lib/media-cache"
import { viewerActions } from "@/lib/viewer-store"
import { formatFullDate } from "@/lib/format"
import { useI18n } from "@/lib/i18n/context"
import { BrowserLogo } from "./browser-logo"
import {DeviceLinkScanner} from "./device-link-scanner"

export function DeviceSessions() {
  const {locale}=useI18n(),router=useRouter()
  const [sessions,setSessions]=useState<DeviceSession[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState("")
  const [expanded,setExpanded]=useState<string|null>(null),[busy,setBusy]=useState<string|null>(null)
  const load=useCallback(async()=>{
    setLoading(true);setError("")
    try {
      if(isMockMode){setSessions([{id:"demo-current",user_agent:navigator.userAgent,created_at:new Date().toISOString(),last_seen_at:new Date().toISOString(),is_current:true}]);return}
      const result=await listDeviceSessions()
      if(result.ok)setSessions(result.sessions);else setError(result.error)
    }catch{setError("Не вдалося завантажити пристрої. Перевірте з’єднання.")}
    finally{setLoading(false)}
  },[])
  useEffect(()=>{const timer=setTimeout(()=>{void load()},0);return()=>clearTimeout(timer)},[load])
  const end=async(id:string,current=false)=>{
    if(busy)return
    if(!await confirm({title:current?"Вийти на цьому пристрої?":id==="others"?"Завершити всі інші сесії?":"Завершити цю сесію?",description:current?"Для наступного входу знадобиться авторизація.":"Доступ цієї сесії до Lumyn буде заблоковано. На пристрої знову з’явиться сторінка входу.",confirmText:current?"Вийти":"Завершити",destructive:true}))return
    if(isMockMode){toast("Це демонстраційна сесія.");return}
    setBusy(id)
    try {
      if(current){await clearPrivateMediaCache();const {error}=await getSupabaseBrowserClient()!.auth.signOut({scope:"local"});if(error)throw error;viewerActions.reset();router.replace("/login");router.refresh();return}
      const result=await endDeviceSession(id)
      if(!result.ok){toast.error(result.error);return}
      toast.success("Сесію завершено");await load()
    }catch{toast.error("Не вдалося завершити сесію. Спробуйте ще раз.")}
    finally{setBusy(null)}
  }
  return <section className="space-y-5">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-xl font-semibold">Пристрої та сесії</h2><p className="mt-2 max-w-lg text-sm leading-6 text-muted-foreground">Усі активні входи до вашого акаунта. Один пристрій може мати кілька сесій у різних браузерах.</p></div><Button variant="outline" size="icon" title="Оновити список пристроїв" aria-label="Оновити список пристроїв" disabled={loading} onClick={()=>void load()}><RefreshCw className={loading?"animate-spin motion-reduce:animate-none":""}/></Button></div>
    <DeviceLinkScanner/>
    {error&&<p role="alert" className="rounded-xl border p-4 text-sm text-destructive">{error}</p>}
    {loading&&!sessions.length?<div className="flex items-center gap-2 rounded-2xl border p-6 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin"/>Завантаження пристроїв…</div>:<div className="space-y-3">{sessions.map(session=>{
      const info=describeDevice(session.user_agent),Icon=info.kind==="phone"?Smartphone:info.kind==="tablet"?Tablet:info.kind==="tv"?Tv:Monitor
      const open=expanded===session.id
      return <article key={session.id} className="overflow-hidden rounded-2xl border bg-card/50">
        <button type="button" aria-expanded={open} onClick={()=>setExpanded(open?null:session.id)} className="group flex w-full items-center gap-4 p-4 text-left outline-none transition-colors hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
          <span className={`relative grid size-14 shrink-0 place-items-center rounded-2xl bg-brand/10 text-brand transition-transform duration-300 motion-reduce:transition-none ${open?"rotate-6 scale-105":"group-active:scale-90"}`}><Icon className="size-7"/><span className="absolute -right-1 -bottom-1 grid size-7 place-items-center rounded-full border bg-background"><BrowserLogo kind={info.browser}/></span></span>
          <span className="min-w-0 flex-1"><span className="flex flex-wrap items-center gap-2 text-sm font-semibold">{info.label} · {info.os}{session.is_current&&<span className="inline-flex items-center gap-1 rounded-full bg-brand/10 px-2 py-0.5 text-[10px] font-medium text-brand"><ShieldCheck className="size-3"/>Цей пристрій</span>}</span><span className="mt-1 block text-xs text-muted-foreground">{info.browserName} · {session.last_seen_at?formatFullDate(session.last_seen_at,locale):"Час активності невідомий"}</span></span><ChevronDown className={`size-4 shrink-0 text-muted-foreground transition-transform motion-reduce:transition-none ${open?"rotate-180":""}`}/>
        </button>
        {open&&<div className="space-y-3 border-t px-4 py-4"><p className="text-xs text-muted-foreground">Вхід: {session.created_at?formatFullDate(session.created_at,locale):"Час невідомий"}</p><p className="text-xs leading-5 text-muted-foreground break-words">{session.user_agent||"Браузер не передав назву пристрою."}</p><Button variant="outline" disabled={Boolean(busy)} onClick={()=>void end(session.id,session.is_current)}>{busy===session.id?<Loader2 className="animate-spin"/>:<LogOut/>}{session.is_current?"Вийти на цьому пристрої":"Завершити сесію"}</Button></div>}
      </article>
    })}</div>}
    {!loading&&!error&&!sessions.length&&<p className="rounded-xl border p-5 text-sm text-muted-foreground">Активних сесій не знайдено. Оновіть сторінку.</p>}
    {sessions.some(session=>!session.is_current)&&<Button variant="outline" disabled={Boolean(busy)} onClick={()=>void end("others")}><LogOut/>Завершити всі інші сесії</Button>}
    <p className="text-xs leading-5 text-muted-foreground">Тип пристрою визначається за даними браузера. Доступ до даних блокується після завершення сесії; відкрита вкладка перевіряє її стан кожні 30 секунд і при поверненні до застосунку.</p>
  </section>
}

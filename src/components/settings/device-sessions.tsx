"use client"

import { useCallback, useEffect, useState } from "react"
import { ChevronDown, Globe, Loader2, LogOut, Monitor, RefreshCw, ShieldCheck, Smartphone, Tablet, Tv } from "lucide-react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { confirm } from "@/components/ui/confirm-dialog"
import { listDeviceSessions, endDeviceSession } from "@/lib/actions/device-sessions"
import { describeDevice, type BrowserKind, type DeviceSession } from "@/lib/device-sessions"
import { isMockMode } from "@/lib/env"
import { getSupabaseBrowserClient } from "@/lib/supabase/client"
import { clearPrivateMediaCache } from "@/lib/media-cache"
import { viewerActions } from "@/lib/viewer-store"
import { formatFullDate } from "@/lib/format"
import { useI18n } from "@/lib/i18n/context"
import {LogoMark} from "@/components/logo"
import {DeviceLinkScanner} from "./device-link-scanner"

function BrowserIcon({kind}:{kind:BrowserKind}) {
  if(kind==="lumyn")return <LogoMark className="size-4"/>
  if(kind==="other")return <Globe className="size-4" />
  return <svg aria-hidden viewBox="0 0 24 24" className="size-5">
    {kind==="chrome"?<><circle cx="12" cy="12" r="11" fill="#34a853"/><path d="M12 1a11 11 0 0 1 9.5 5.5H12L7.3 14.7 2.5 6.5A11 11 0 0 1 12 1" fill="#ea4335"/><path d="M21.5 6.5A11 11 0 0 1 12 23l4.7-8.3L12 6.5" fill="#fbbc04"/><circle cx="12" cy="12" r="5" fill="#4285f4" stroke="white" strokeWidth="1.4"/></>
      :kind==="safari"?<><circle cx="12" cy="12" r="10.5" fill="#1688ec"/><circle cx="12" cy="12" r="8" fill="none" stroke="white" strokeDasharray="1 2"/><path d="m16.5 6-2 8-7 4 2-8Z" fill="white"/><path d="m16.5 6-2 8-5-4Z" fill="#f85158"/></>
      :kind==="firefox"?<><circle cx="12" cy="13" r="10" fill="#6e36bb"/><path d="M20 2c-1 5 4 7 2 13-2 8-15 10-20 2C0 12 2 7 5 5l1 5 4-2-2 5c4 6 10 3 10-1-4 0-5-2-5-4 3 1 5 0 7-6" fill="#ff8a20"/></>
      :kind==="edge"?<><path d="M23 13C25 2 11-3 4 4-2 10 0 23 12 23c5 0 9-3 10-6-8 4-15 0-13-5 2-5 10-4 14 1" fill="#168eea"/><path d="M23 13C24 3 14-2 7 2c8-1 14 6 8 10-8-2-13 2-8 7 5 4 13 1 15-2-8 4-15 0-13-5 3-4 10-3 14 1" fill="#19b79d"/></>
      :kind==="opera"?<><ellipse cx="12" cy="12" rx="10" ry="11" fill="#f32648"/><ellipse cx="12" cy="12" rx="5.5" ry="8" fill="var(--background)"/></>
      :<><circle cx="12" cy="12" r="11" fill="#7656dc"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(-28 12 12)" fill="none" stroke="white" strokeWidth="1.7"/><circle cx="12" cy="12" r="4.5" fill="#bcb0ff"/></>}
  </svg>
}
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
          <span className={`relative grid size-14 shrink-0 place-items-center rounded-2xl bg-brand/10 text-brand transition-transform duration-300 motion-reduce:transition-none ${open?"rotate-6 scale-105":"group-active:scale-90"}`}><Icon className="size-7"/><span className="absolute -right-1 -bottom-1 grid size-7 place-items-center rounded-full border bg-background"><BrowserIcon kind={info.browser}/></span></span>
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

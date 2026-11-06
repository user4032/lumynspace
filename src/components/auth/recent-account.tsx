"use client"

import {useEffect,useState} from "react"
import Link from "next/link"
import {ArrowRight,Loader2,X} from "lucide-react"
import {Button} from "@/components/ui/button"
import {UserAvatar} from "@/components/user-avatar"
import {usePublicAccount} from "@/components/public-account"
import {clearPrivateMediaCache} from "@/lib/media-cache"
import {getSupabaseBrowserClient} from "@/lib/supabase/client"
import {forgetRecentLogin,readRecentLogin,type RecentLogin} from "@/lib/recent-login"
import {toast} from "sonner"
import type {User} from "@/types"
import {assuranceDecision} from "@/lib/auth-assurance"

export function useRecentLogin(){
  const [recent,setRecent]=useState<RecentLogin|null>(null)
  useEffect(()=>{
    const update=()=>{try{setRecent(readRecentLogin(localStorage))}catch{setRecent(null)}}
    const timer=setTimeout(update,0)
    window.addEventListener("storage",update);window.addEventListener("lumyn:recent-login",update)
    return()=>{clearTimeout(timer);window.removeEventListener("storage",update);window.removeEventListener("lumyn:recent-login",update)}
  },[])
  return recent
}

export function RecentAccount({recent,next,onUse,onForget}:{recent:RecentLogin|null;next:string;onUse:(recent:RecentLogin)=>void;onForget:()=>void}){
  const account=usePublicAccount(),[busy,setBusy]=useState(false)
  const [verifiedId,setVerifiedId]=useState<string|null>(null)
  const accountId=account.status==="signed-in"?account.user?.id:null
  useEffect(()=>{
    const client=getSupabaseBrowserClient()
    let revision=0,stopped=false
    const timers=new Set<ReturnType<typeof setTimeout>>()
    const check=()=>{
      const current=++revision
      const timer=setTimeout(()=>{
        timers.delete(timer)
        if(!client||!accountId){setVerifiedId(null);return}
        void Promise.all([client.auth.getUser(),client.auth.mfa.getAuthenticatorAssuranceLevel(),client.rpc("my_session_status")]).then(([auth,aal,status])=>{
          if(!stopped&&current===revision)setVerifiedId(auth.data.user?.id===accountId&&status.data===true&&assuranceDecision(aal.data,aal.error)==="allowed"?accountId:null)
        }).catch(()=>{if(!stopped&&current===revision)setVerifiedId(null)})
      },0)
      timers.add(timer)
    }
    const subscription=client?.auth.onAuthStateChange(check)
    check()
    return()=>{stopped=true;revision++;for(const timer of timers)clearTimeout(timer);subscription?.data.subscription.unsubscribe()}
  },[accountId])
  const active=accountId&&accountId===verifiedId?account.user:null
  const user=active??(recent?{...recent,bio:"",status:"",joinedAt:"",followers:0,following:0,postsCount:0} as User:null)
  if(!user)return null
  const switchAccount=async()=>{
    setBusy(true)
    try{const client=getSupabaseBrowserClient();if(client){const {error}=await client.auth.signOut({scope:"local"});if(error)throw error}await clearPrivateMediaCache();forgetRecentLogin();onForget()}
    catch{toast.error("Не вдалося змінити акаунт. Спробуйте ще раз.")}
    finally{setBusy(false)}
  }
  return <section className="mb-6 rounded-2xl border bg-card/70 p-4" aria-label={active?"Поточний акаунт":"Останній акаунт"}>
    <div className="flex items-center gap-3"><UserAvatar user={user} size="lg"/><div className="min-w-0 flex-1"><p className="text-xs text-muted-foreground">{active?"Ви вже увійшли як":"Минулого разу ви входили як"}</p><p className="mt-1 truncate text-sm font-semibold">{user.username?`@${user.username}`:user.name}</p></div>{!active&&<Button variant="ghost" size="icon-sm" title="Прибрати з цього пристрою" aria-label="Прибрати останній акаунт" onClick={()=>{forgetRecentLogin();onForget()}}><X/></Button>}</div>
    <div className="mt-4 flex flex-wrap gap-2">{active?<Button asChild className="flex-1 rounded-xl"><Link href={next}>Продовжити <ArrowRight/></Link></Button>:<Button className="flex-1 rounded-xl" onClick={()=>{if(recent)onUse(recent)}}>Увійти знову <ArrowRight/></Button>}<Button variant="outline" className="rounded-xl" disabled={busy} onClick={()=>void switchAccount()}>{busy&&<Loader2 className="animate-spin"/>}Інший акаунт</Button></div>
    {!active&&<p className="mt-3 text-[11px] leading-5 text-muted-foreground">Збережено на цьому пристрої. Для входу потрібне підтвердження.</p>}
  </section>
}

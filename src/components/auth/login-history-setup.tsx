"use client"

import {useEffect} from "react"
import {getSupabaseBrowserClient} from "@/lib/supabase/client"
import {assuranceDecision} from "@/lib/auth-assurance"
import {clearLoginAttempt,pendingLoginMethod,readRecentLogin,rememberLogin,soleLoginMethod} from "@/lib/recent-login"

export function LoginHistorySetup(){
  useEffect(()=>{
    const client=getSupabaseBrowserClient()
    if(!client)return
    let revision=0,stopped=false
    const timers=new Set<ReturnType<typeof setTimeout>>()
    const {data:{subscription}}=client.auth.onAuthStateChange((event,session)=>{
      const current=++revision
      if(!session?.user||session.user.is_anonymous||event==="SIGNED_OUT")return
      const timer=setTimeout(()=>{
        timers.delete(timer)
        void (async()=>{
          const [{data:auth},{data:aal,error:aalError},status]=await Promise.all([client.auth.getUser(),client.auth.mfa.getAuthenticatorAssuranceLevel(),client.rpc("my_session_status")])
          if(stopped||current!==revision||!auth.user||auth.user.id!==session.user.id||status.data!==true||assuranceDecision(aal,aalError)!=="allowed")return
          const {data:profile}=await client.from("profiles").select("username,display_name,avatar_url").eq("id",auth.user.id).maybeSingle()
          if(stopped||current!==revision)return
          const previous=readRecentLogin(localStorage)
          const inferred=previous?.id===auth.user.id&&previous.method?null:soleLoginMethod(auth.user.app_metadata?.providers)
          rememberLogin({id:auth.user.id,name:profile?.display_name||auth.user.user_metadata?.full_name||"Акаунт Lumyn",username:profile?.username||"",email:auth.user.email||"",avatarUrl:profile?.avatar_url||null},pendingLoginMethod()??inferred)
          clearLoginAttempt()
        })().catch(()=>{})
      },0)
      timers.add(timer)
    })
    return()=>{stopped=true;revision++;subscription.unsubscribe();for(const timer of timers)clearTimeout(timer)}
  },[])
  return null
}

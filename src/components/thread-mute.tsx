"use client"

import { useEffect,useState,useTransition } from "react"
import { BellOff } from "lucide-react"
import { toast } from "sonner"
import { useMe } from "@/lib/viewer-store"
import { getSupabaseBrowserClient } from "@/lib/supabase/client"
import { mutePostThread } from "@/lib/actions/calm"
import { Button } from "./ui/button"

export function ThreadMute({ postId }: { postId:string }) {
  const me=useMe()
  const [state,setState]=useState({ owner:"",muted:false })
  const [pending,start]=useTransition()
  useEffect(()=>{
    const client=getSupabaseBrowserClient()
    if (!client || !me.id) return
    let cancelled=false
    void client.from("post_thread_mutes").select("post_id").eq("user_id",me.id).eq("post_id",postId).maybeSingle().then(result=>{
      if (!cancelled && !result.error) setState({owner:me.id,muted:!!result.data})
    })
    return ()=>{cancelled=true}
  },[me.id,postId])
  if (!state.owner || state.owner!==me.id) return null
  return <Button variant="ghost" size="sm" className="my-2 text-xs" aria-pressed={state.muted} disabled={pending} onClick={()=>start(async()=>{
    const result=await mutePostThread(postId,!state.muted)
    if (!result.ok) {toast.error(result.error);return}
    setState({owner:me.id,muted:!state.muted})
    toast.success(state.muted ? "Сповіщення гілки увімкнено" : "Нові сповіщення цієї гілки вимкнено")
  })}><BellOff/>{state.muted ? "Увімкнути сповіщення гілки" : "Не сповіщати про цю гілку"}</Button>
}

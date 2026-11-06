"use client"

import {useEffect,useRef,useState} from "react"
import Link from "next/link"
import {Loader2} from "lucide-react"
import {Button} from "@/components/ui/button"
import {Logo} from "@/components/logo"
import {desktopBridge} from "@/lib/desktop-bridge"
import {getSupabaseBrowserClient} from "@/lib/supabase/client"
import {safeReturnPath} from "@/lib/auth-assurance"

export function DesktopComplete(){
  const [error,setError]=useState("")
  const input=useRef<URLSearchParams|null>(null)
  useEffect(()=>{
    let stopped=false
    const fragment=input.current??=new URLSearchParams(window.location.hash.slice(1)),bridge=desktopBridge(),code=fragment.get("code")
    window.history.replaceState(null,"",window.location.pathname)
    const client=getSupabaseBrowserClient()
    const timer=setTimeout(()=>{
      if(!bridge||fragment.get("state")!==bridge.state||!code||!client){setError("Не вдалося завершити вхід. Поверніться до форми й спробуйте ще раз.");return}
      void client.auth.exchangeCodeForSession(code).then(({error})=>{
        if(stopped)return
        if(error)setError("Посилання для входу вже використане або застаріло. Спробуйте ще раз.")
        else window.location.replace(safeReturnPath(fragment.get("next")))
      }).catch(()=>{if(!stopped)setError("Не вдалося під’єднатися. Перевірте з’єднання й повторіть вхід.")})
    },0)
    return()=>{stopped=true;clearTimeout(timer)}
  },[])
  return <main className="grid min-h-dvh place-items-center p-6"><div className="max-w-sm space-y-6 text-center"><div className="flex justify-center"><Logo/></div>{error?<><p role="alert" className="text-sm text-muted-foreground">{error}</p><Button asChild><Link href="/login">Повернутися до входу</Link></Button></>:<p className="flex items-center justify-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin"/>Завершуємо вхід у Lumyn…</p>}</div></main>
}

"use client"

import {useEffect,useRef,useState} from "react"
import {useRouter,useSearchParams} from "next/navigation"
import {Loader2,QrCode,RefreshCw,Smartphone,Check} from "lucide-react"
import {Button} from "@/components/ui/button"
import {getSupabaseBrowserClient} from "@/lib/supabase/client"
import {safeReturnPath,assuranceDecision} from "@/lib/auth-assurance"
import {qrCodePath} from "@/lib/qr-code"
import {usePublicAccount} from "@/components/public-account"
import {beginLoginAttempt,clearLoginAttempt} from "@/lib/recent-login"
import {useRecentLogin} from "./recent-account"

type Pair = {id:string;secret:string;url:string;code:string;expiresAt:string}
export function QrLogin() {
  const account=usePublicAccount(),router=useRouter(),params=useSearchParams()
  const next=safeReturnPath(params.get("next"))
  const recent=useRecentLogin()
  const [pair,setPair]=useState<Pair|null>(null),[error,setError]=useState(""),[status,setStatus]=useState("loading"),[attempt,setAttempt]=useState(0)
  const consumed=useRef(false)
  useEffect(()=>{
    if(account.status!=="guest"||!window.matchMedia("(min-width: 1024px)").matches)return
    let stopped=false,timer:ReturnType<typeof setTimeout>,started:Pair|null=null
    const controller=new AbortController()
    const api=async(body:object)=>{
      const response=await fetch("/api/auth/device-link",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body),signal:controller.signal})
      const result=await response.json()
      if(!response.ok)throw Error(result.error||"Не вдалося завантажити QR-код.")
      return result
    }
    const start=async()=>{
      try {
        const data=await api({action:"start"}) as Pair
        if(stopped)return
        started=data;consumed.current=false;setPair(data);setStatus("pending");setError("")
        const poll=async()=>{
          if(stopped||consumed.current)return
          if(Date.now()>=new Date(data.expiresAt).getTime()){setStatus("expired");return}
          try {
            const state=await api({action:"poll",id:data.id,secret:data.secret})
            if(stopped)return
            if(state.status==="approved"&&state.tokenHash){
              consumed.current=true;setStatus("approved")
              const client=getSupabaseBrowserClient()
              if(!client)throw Error("Вхід недоступний.")
              beginLoginAttempt("qr")
              const verified=await client.auth.verifyOtp({type:"magiclink",token_hash:state.tokenHash})
              if(verified.error){clearLoginAttempt();throw Error("Не вдалося завершити вхід. Оновіть QR-код.")}
              await api({action:"complete",id:data.id,secret:data.secret}).catch(()=>{})
              const assurance=await client.auth.mfa.getAuthenticatorAssuranceLevel()
              const decision=assuranceDecision(assurance.data,assurance.error)
              if(decision==="error")throw Error("Не вдалося перевірити захист акаунта.")
              router.replace(decision==="mfa"?`/auth/mfa?next=${encodeURIComponent(next)}`:next);router.refresh();return
            }
            if(state.status==="expired"||state.status==="rejected"){setStatus(state.status);return}
            setError("")
          }catch(reason){if(stopped)return;setError(reason instanceof Error?reason.message:"Помилка з’єднання.");if(consumed.current){setStatus("failed");return}}
          if(!stopped)timer=setTimeout(()=>void poll(),2500)
        }
        timer=setTimeout(()=>void poll(),2000)
      }catch(reason){if(!stopped){setStatus("failed");setError(reason instanceof Error?reason.message:"Не вдалося завантажити QR-код.")}}
    }
    void start()
    return()=>{
      stopped=true;controller.abort();clearTimeout(timer)
      if(started&&!consumed.current)void fetch("/api/auth/device-link",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"cancel",id:started.id,secret:started.secret}),keepalive:true}).catch(()=>{})
    }
  },[account.status,attempt,next,router])
  const code=pair?qrCodePath(pair.url):null
  if(account.status==="signed-in")return null
  return <aside className="hidden w-full max-w-[300px] flex-col items-center border-l border-foreground/10 pl-10 lg:flex" aria-label="Вхід за QR-кодом">
    <div className="mb-5 inline-flex items-center gap-2 text-sm font-semibold"><QrCode className="size-4"/>Увійти через телефон</div>
    {recent?.method==="qr"&&<span className="mb-3 rounded-full bg-foreground/8 px-2 py-1 text-[10px] text-muted-foreground">Останній раз використано</span>}
    <div className="login-qr-glass relative grid size-[224px] place-items-center overflow-hidden rounded-[28px] border border-foreground/10 bg-card p-4 shadow-lg shadow-black/5">
      {status==="pending"&&code?<svg viewBox={`0 0 ${code.size} ${code.size}`} className="size-full rounded-xl bg-white" aria-label="QR-код для підключення пристрою" role="img" shapeRendering="crispEdges"><rect width={code.size} height={code.size} fill="white"/><path d={code.path} fill="#111116"/></svg>:status==="loading"?<Loader2 className="size-7 animate-spin text-muted-foreground"/>:status==="approved"?<Check className="size-12 text-brand"/>:<div className="px-3 text-center"><QrCode className="mx-auto mb-3 size-9 text-muted-foreground"/><p className="text-sm font-medium">{status==="expired"?"Код застарів":status==="rejected"?"Вхід відхилено":"QR-вхід недоступний"}</p><Button variant="ghost" size="sm" className="mt-3" onClick={()=>{setStatus("loading");setError("");setPair(null);setAttempt(x=>x+1)}}><RefreshCw className="size-3.5"/>Оновити код</Button></div>}
    </div>
    {status==="pending"&&pair&&<p className="mt-4 text-xs text-muted-foreground">Код підтвердження <strong className="ml-1 font-mono text-sm tracking-[.18em] text-foreground">{pair.code}</strong></p>}
    <p className="mt-5 flex items-start gap-2 text-center text-xs leading-6 text-muted-foreground"><Smartphone className="mt-1 size-4 shrink-0"/><span>У Lumyn на телефоні відкрийте «Налаштування → Пристрої → Підключити пристрій» або скануйте камерою. Звірте код і підтвердьте вхід.</span></p>
    {error&&<p role="status" className="mt-3 text-center text-xs leading-5 text-muted-foreground">{error}</p>}
  </aside>
}

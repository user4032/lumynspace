"use client"

import Link from "next/link"
import {useCallback,useEffect,useState} from "react"
import {useSearchParams} from "next/navigation"
import {ArrowLeft,Check,Loader2,Monitor,ShieldCheck,X} from "lucide-react"
import {Button} from "@/components/ui/button"
import {validDeviceLinkId} from "@/lib/device-link-id"
import {Logo} from "@/components/logo"

type RequestInfo={status:string;code?:string;device?:string}
export function DeviceLinkApproval(){
  const params=useSearchParams(),id=params.get("id")
  const [request,setRequest]=useState<RequestInfo|null>(null),[account,setAccount]=useState(""),[error,setError]=useState(""),[busy,setBusy]=useState(true),[auth,setAuth]=useState<"login"|"mfa"|null>(null)
  const next=`/auth/device?id=${id||""}`
  const review=useCallback(async(action:string,signal?:AbortSignal)=>{
    const response=await fetch("/api/auth/device-link/review",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action,id}),signal})
    const result=await response.json()
    if(!response.ok){if(response.status===401)setAuth("login");if(result.mfa)setAuth("mfa");throw Error(result.error||"Не вдалося перевірити запит.")}
    return result
  },[id])
  useEffect(()=>{
    if(!validDeviceLinkId(id)){queueMicrotask(()=>{setError("Некоректне посилання для підключення.");setBusy(false)});return}
    const controller=new AbortController()
    const timer=setTimeout(()=>void review("inspect",controller.signal).then(data=>{if(!controller.signal.aborted){setRequest(data.request);setAccount(data.account)}}).catch(reason=>{if(!controller.signal.aborted)setError(reason.message)}).finally(()=>{if(!controller.signal.aborted)setBusy(false)}),0)
    return()=>{clearTimeout(timer);controller.abort()}
  },[id,review])
  const decide=async(action:string)=>{
    setBusy(true);setError("")
    try {const data=await review(action);setRequest(data.request)}catch(reason){setError(reason instanceof Error?reason.message:"Не вдалося підтвердити вхід.")}finally{setBusy(false)}
  }
  const approved=request&&["approved","issuing","issued","completed"].includes(request.status)
  return <section className="w-full max-w-md rounded-[28px] border border-foreground/10 bg-card/70 p-7 shadow-2xl shadow-black/5 sm:p-9">
    <Logo/><div className="mt-8 grid size-14 place-items-center rounded-2xl bg-foreground/5">{approved?<ShieldCheck className="size-7"/>:<Monitor className="size-7"/>}</div>
    <h1 className="mt-5 text-2xl font-semibold tracking-tight">{approved?"Вхід дозволено":request?.status==="rejected"?"Вхід відхилено":request?.status==="expired"?"Запит застарів":"Підключити пристрій?"}</h1>
    {request?.status==="pending"&&<><p className="mt-4 text-sm leading-6 text-muted-foreground">На цьому пристрої буде відкрито ваш акаунт <strong className="text-foreground">{account}</strong>.</p><div className="mt-5 rounded-2xl border bg-foreground/[0.025] p-4"><p className="text-sm font-medium">{request.device}</p><p className="mt-4 text-xs text-muted-foreground">Звірте код із вікном входу</p><p className="mt-2 font-mono text-3xl font-semibold tracking-[.25em]">{request.code}</p></div><p className="mt-4 text-xs leading-6 text-muted-foreground">Дозволяйте лише вхід, який почали ви. Після підтвердження новий пристрій з’явиться у списку сесій.</p><div className="mt-6 grid grid-cols-2 gap-3"><Button variant="outline" disabled={busy} onClick={()=>void decide("reject")}><X/>Відхилити</Button><Button disabled={busy} onClick={()=>void decide("approve")}>{busy?<Loader2 className="animate-spin"/>:<Check/>}Так, це я</Button></div></>}
    {approved&&<p role="status" className="mt-4 text-sm leading-7 text-muted-foreground">Поверніться до нового пристрою та завершіть вхід. Двофакторний захист, якщо він увімкнений, залишається обов’язковим.</p>}
    {request?.status==="expired"&&<p className="mt-4 text-sm text-muted-foreground">Оновіть QR-код на пристрої, який підключаєте.</p>}
    {busy&&!request&&<Loader2 className="mt-6 size-6 animate-spin text-muted-foreground"/>}
    {error&&<p role="alert" className="mt-4 text-sm leading-6 text-muted-foreground">{error}</p>}
    {auth&&<Button asChild className="mt-5 w-full"><Link href={`${auth==="mfa"?"/auth/mfa":"/login"}?next=${encodeURIComponent(next)}`}>{auth==="mfa"?"Підтвердити захист":"Увійти, щоб підтвердити"}</Link></Button>}
    <Button asChild variant="outline" className="mt-6 min-h-11 w-full"><Link href="/settings/devices"><ArrowLeft className="size-4"/>Повернутися до Lumyn</Link></Button>
  </section>
}

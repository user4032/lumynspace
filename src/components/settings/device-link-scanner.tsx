"use client"

import {useEffect,useRef,useState} from "react"
import {useRouter} from "next/navigation"
import {Camera,QrCode,ArrowRight,Loader2} from "lucide-react"
import {Button} from "@/components/ui/button"
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription} from "@/components/ui/dialog"
import {deviceLinkFromUrl} from "@/lib/device-link-id"

type Detector={detect:(source:HTMLCanvasElement)=>Promise<{rawValue:string}[]>}
export function DeviceLinkScanner(){
  const [open,setOpen]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(""),[url,setUrl]=useState("")
  const video=useRef<HTMLVideoElement>(null),stream=useRef<MediaStream|null>(null),timer=useRef<ReturnType<typeof setTimeout>|null>(null)
  const active=useRef(false),router=useRouter()
  const stop=()=>{active.current=false;stream.current?.getTracks().forEach(track=>track.stop());stream.current=null;if(timer.current)clearTimeout(timer.current);timer.current=null}
  useEffect(()=>()=>{active.current=false;stream.current?.getTracks().forEach(track=>track.stop());if(timer.current)clearTimeout(timer.current)},[])
  const follow=(value:string)=>{
    const path=deviceLinkFromUrl(value,window.location.origin)
    if(!path){setError("Це не QR-код входу Lumyn. Скануйте код зі сторінки входу.");return false}
    stop();setOpen(false);router.push(path);return true
  }
  const scan=async()=>{
    setError("");setBusy(true)
    const DetectorType=(window as Window&{BarcodeDetector?:new(options:{formats:string[]})=>Detector}).BarcodeDetector
    try{
      stop();active.current=true
      let detector:Detector|null=null
      try{if(DetectorType)detector=new DetectorType({formats:["qr_code"]})}catch{}
      const decode=detector?null:(await import("@/lib/vendor/jsqr.js")).default
      if(!active.current)return
      const camera=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"}},audio:false})
      if(!active.current){camera.getTracks().forEach(track=>track.stop());return}
      stream.current=camera
      if(!video.current){stop();return}
      video.current.srcObject=camera;await video.current.play()
      const canvas=document.createElement("canvas");canvas.width=640;canvas.height=640
      const graphics=canvas.getContext("2d",{willReadFrequently:true})
      if(!graphics)throw Error("canvas")
      const tick=async()=>{
        if(!active.current||!video.current)return
        try{
          const side=Math.min(video.current.videoWidth,video.current.videoHeight)
          if(side>0){
            graphics.drawImage(video.current,(video.current.videoWidth-side)/2,(video.current.videoHeight-side)/2,side,side,0,0,640,640)
            const codes=detector?await detector.detect(canvas):[{rawValue:decode!(graphics.getImageData(0,0,640,640).data,640,640,{inversionAttempts:"dontInvert"})?.data||""}]
            for(const code of codes)if(code.rawValue&&follow(code.rawValue))return
          }
        }catch{}
        if(active.current)timer.current=setTimeout(()=>void tick(),250)
      }
      void tick()
    }catch{stop();setError("Не вдалося відкрити камеру. Перевірте дозвіл браузера або скористайтеся камерою телефону.")}
    finally{setBusy(false)}
  }
  return <>
    <Button variant="outline" className="group w-full justify-start rounded-2xl px-4 py-6" onClick={()=>{setError("");setOpen(true)}}><QrCode className="transition-transform group-hover:rotate-6 motion-reduce:transition-none"/><span className="flex-1 text-left">Підключити новий пристрій</span><ArrowRight className="size-4 text-muted-foreground"/></Button>
    <Dialog open={open} onOpenChange={value=>{if(!value)stop();setOpen(value)}}><DialogContent className="max-w-md rounded-3xl"><DialogHeader><DialogTitle>Скануйте QR-код входу</DialogTitle><DialogDescription>Відкрийте Lumyn на новому пристрої, скануйте код біля форми входу та підтвердьте підключення.</DialogDescription></DialogHeader>
      <video ref={video} playsInline muted className="aspect-square w-full rounded-2xl bg-muted object-cover" aria-label="Камера для сканування QR-коду"/>
      <Button variant="outline" disabled={busy} onClick={()=>void scan()}>{busy?<Loader2 className="animate-spin"/>:<Camera/>}Увімкнути камеру</Button>
      {error&&<p role="status" className="text-xs leading-6 text-muted-foreground">{error}</p>}
      <form className="flex gap-2" onSubmit={event=>{event.preventDefault();follow(url)}}><input aria-label="Посилання з QR-коду" value={url} onChange={event=>setUrl(event.target.value)} placeholder="Вставити посилання з QR-коду" className="h-10 min-w-0 flex-1 rounded-xl border bg-background px-3 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"/><Button type="submit" size="icon" aria-label="Перевірити посилання"><ArrowRight/></Button></form>
    </DialogContent></Dialog>
  </>
}

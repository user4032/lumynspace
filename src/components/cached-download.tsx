"use client"

import { useRef, useState, type ReactNode } from "react"
import { toast } from "sonner"

export function CachedDownload({url,name,className,children}:{url?:string;name:string;className?:string;children:ReactNode}) {
  const busyRef=useRef(false),[busy,setBusy]=useState(false)
  return <a href={url} download={name} className={className} aria-busy={busy||undefined} onClick={async event=>{
    if(!url||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return
    event.preventDefault()
    if(busyRef.current)return
    busyRef.current=true;setBusy(true)
    try {
      const response=await fetch(url,{credentials:new URL(url,window.location.href).origin===window.location.origin?"same-origin":"omit"})
      if(!response.ok)throw new Error("download")
      if(Number(response.headers.get("content-length"))>64*1024*1024){window.location.assign(url);return}
      const blob=await response.blob(),objectUrl=URL.createObjectURL(blob),link=document.createElement("a")
      link.href=objectUrl;link.download=name;document.body.append(link);link.click();link.remove()
      setTimeout(()=>URL.revokeObjectURL(objectUrl),60000)
    }catch{toast.error("Не вдалося завантажити файл. Спробуйте ще раз.")}
    finally{busyRef.current=false;setBusy(false)}
  }}>{children}</a>
}

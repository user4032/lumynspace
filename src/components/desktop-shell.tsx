"use client"

import { useEffect, useState } from "react"
import { Minus, Square, Copy, X, Ellipsis, ArrowUpRight, Info, LifeBuoy, Shield, Scale, RefreshCw, ArrowLeft } from "lucide-react"
import { Logo } from "./logo"
import { desktopBridge } from "@/lib/desktop-bridge"
import { desktopExternalUrl } from "@/lib/desktop-shell"
import { Popover, PopoverTrigger, PopoverContent } from "./ui/popover"
import { Tooltip, TooltipTrigger, TooltipContent } from "./ui/tooltip"

export function DesktopWindowButtons() {
  const [maximized,setMaximized] = useState(false)
  useEffect(()=>{
    const update = (event:Event)=>setMaximized(Boolean((event as CustomEvent).detail?.maximized))
    window.addEventListener("lumyn-window-state",update)
    return ()=>window.removeEventListener("lumyn-window-state",update)
  },[])
  return <div className="desktop-only desktop-window-buttons" aria-label="Керування вікном">
    {[
      {command:"minimize",label:"Згорнути",icon:Minus},
      {command:"maximize",label:maximized?"Відновити розмір":"Розгорнути",icon:maximized?Copy:Square},
      {command:"close",label:"Закрити",icon:X},
    ].map(item=><Tooltip key={item.command}><TooltipTrigger asChild><button type="button" className="desktop-window-button" data-window-command={item.command} aria-label={item.label} onClick={()=>desktopBridge()?.postMessage({type:"window-command",command:item.command})}><item.icon className="size-4" strokeWidth={1.5}/></button></TooltipTrigger><TooltipContent>{item.label}</TooltipContent></Tooltip>)}
  </div>
}

export function DesktopInfoMenu() {
  const [open,setOpen] = useState(false)
  return <div className="desktop-only desktop-no-drag"><Popover open={open} onOpenChange={setOpen}>
    <PopoverTrigger aria-label="Про додаток і допомога" className="grid size-9 place-items-center rounded-xl text-muted-foreground transition-colors hover:bg-foreground/8 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><Ellipsis className="size-5"/></PopoverTrigger>
    <PopoverContent align="end" className="w-64 rounded-2xl p-2" aria-label="Про додаток і допомога">
      <div className="px-3 py-2"><p className="text-sm font-semibold">Lumyn для Windows</p><p className="mt-1 text-xs text-muted-foreground">Інформація відкриється у браузері</p></div>
      {[
        {label:"Про Lumyn",href:"/about",icon:Info},{label:"Підтримка",href:"/contact#support",icon:LifeBuoy},
        {label:"Приватність",href:"/privacy",icon:Shield},{label:"Умови та правила",href:"/terms",icon:Scale},
      ].map(item=><a key={item.href} href={`https://lumyn.space${item.href}`} className="flex min-h-10 items-center gap-3 rounded-xl px-3 text-sm transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" onClick={()=>setOpen(false)}><item.icon className="size-4"/>{item.label}<ArrowUpRight className="ml-auto size-3.5 text-muted-foreground"/></a>)}
      <div className="mt-1 grid grid-cols-2 gap-1 border-t pt-2">{[{command:"back",label:"Назад",icon:ArrowLeft},{command:"reload",label:"Оновити",icon:RefreshCw}].map(item=><button type="button" key={item.command} className="flex h-9 items-center justify-center gap-2 rounded-xl text-xs text-muted-foreground hover:bg-muted" onClick={()=>{desktopBridge()?.postMessage({type:"window-command",command:item.command});setOpen(false)}}><item.icon className="size-3.5"/>{item.label}</button>)}</div>
    </PopoverContent>
  </Popover></div>
}

export function DesktopShell() {
  useEffect(()=>{
    const bridge = desktopBridge()
    if(!bridge?.shell)return
    const click = (event:MouseEvent)=>{
      if(event.defaultPrevented||event.button!==0)return
      const anchor = event.target instanceof Element ? event.target.closest("a[href]") : null
      const target = anchor?.getAttribute("href")
      const external = target ? desktopExternalUrl(target,window.location.origin) : null
      if(!external)return
      event.preventDefault()
      bridge.postMessage({type:"open-external",url:external})
    }
    document.addEventListener("click",click,true)
    bridge.postMessage({type:"desktop-ready"})
    return ()=>document.removeEventListener("click",click,true)
  },[])
  return <div className="desktop-only desktop-titlebar desktop-glass" data-desktop-frame>
    <div className="flex items-center gap-2"><Logo/><span className="ml-3 border-l border-foreground/10 pl-3 text-[11px] text-muted-foreground">для Windows</span></div>
    <div className="desktop-no-drag ml-auto flex items-center gap-2"><DesktopInfoMenu/><DesktopWindowButtons/></div>
  </div>
}

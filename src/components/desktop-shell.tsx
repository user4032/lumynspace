"use client"

import { useEffect, useState } from "react"
import { Minus, Square, Copy, X, ArrowLeft, ArrowRight } from "lucide-react"
import { Logo } from "./logo"
import { desktopBridge } from "@/lib/desktop-bridge"
import { desktopExternalUrl } from "@/lib/desktop-shell"
import { Tooltip, TooltipTrigger, TooltipContent } from "./ui/tooltip"

export function DesktopWindowButtons() {
  const [maximized,setMaximized] = useState(false)
  useEffect(()=>{
    const update = (event:Event)=>setMaximized(Boolean((event as CustomEvent).detail?.maximized))
    window.addEventListener("lumyn-window-state",update)
    desktopBridge()?.postMessage({type:"window-command",command:"state"})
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

export function DesktopHistoryButtons() {
  const [history,setHistory]=useState({back:false,forward:false})
  useEffect(()=>{
    const update=(event:Event)=>{const detail=(event as CustomEvent).detail;setHistory({back:Boolean(detail?.canGoBack),forward:Boolean(detail?.canGoForward)})}
    window.addEventListener("lumyn-window-state",update)
    desktopBridge()?.postMessage({type:"window-command",command:"state"})
    return()=>window.removeEventListener("lumyn-window-state",update)
  },[])
  return <div className="desktop-only desktop-no-drag desktop-history-buttons" aria-label="Навігація між сторінками">
    {[
      {command:"back",label:"Назад",shortcut:"Alt+ArrowLeft",hint:"Alt + ←",icon:ArrowLeft,enabled:history.back},
      {command:"forward",label:"Вперед",shortcut:"Alt+ArrowRight",hint:"Alt + →",icon:ArrowRight,enabled:history.forward},
    ].map(item=><Tooltip key={item.command}><TooltipTrigger asChild><button type="button" aria-label={item.label} aria-keyshortcuts={item.shortcut} data-history-command={item.command} disabled={!item.enabled} className="desktop-history-button" onClick={()=>desktopBridge()?.postMessage({type:"window-command",command:item.command})}><item.icon className="size-4" strokeWidth={1.7}/></button></TooltipTrigger><TooltipContent>{item.label}<span className="ml-2 opacity-55">{item.hint}</span></TooltipContent></Tooltip>)}
  </div>
}

export function DesktopShell() {
  useEffect(()=>{
    const bridge = desktopBridge()
    if(!bridge?.shell)return
    const ready=()=>bridge.postMessage({type:"desktop-ready"})
    const key=(event:KeyboardEvent)=>{
      if(event.defaultPrevented||event.repeat||event.isComposing)return
      const command=!event.ctrlKey&&!event.metaKey&&!event.shiftKey
        ?event.key==="F1"&&!event.altKey?"help":event.altKey&&event.key==="ArrowLeft"?"back":event.altKey&&event.key==="ArrowRight"?"forward":event.key==="F5"&&!event.altKey?"reload":null
        :event.ctrlKey&&!event.metaKey&&!event.altKey&&!event.shiftKey&&event.key.toLowerCase()==="r"?"reload":null
      if(!command)return
      event.preventDefault();bridge.postMessage({type:"window-command",command})
    }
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
    window.addEventListener("keydown",key,true)
    window.addEventListener("pageshow",ready)
    ready()
    return ()=>{document.removeEventListener("click",click,true);window.removeEventListener("keydown",key,true);window.removeEventListener("pageshow",ready)}
  },[])
  return <div className="desktop-only desktop-titlebar desktop-glass" data-desktop-frame>
    <div className="flex items-center gap-5"><Logo/><DesktopHistoryButtons/></div>
    <div className="desktop-no-drag ml-auto flex items-center gap-2"><DesktopWindowButtons/></div>
  </div>
}

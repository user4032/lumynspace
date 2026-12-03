"use client"

import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type PointerEvent } from "react"
import { CornerUpLeft } from "lucide-react"
import { cn } from "@/lib/utils"

export function MessageGesture({ children, className, style, disabled = false, onHold, onReply }: {
  children: ReactNode
  className?: string
  style?: CSSProperties
  disabled?: boolean
  onHold: () => void
  onReply: () => void
}) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const gesture = useRef<{id:number;x:number;y:number;dragging:boolean;held:boolean}|null>(null)
  const suppressClick = useRef(0)
  const [offset,setOffset] = useState(0)
  const [dragging,setDragging] = useState(false)
  const cancelTimer = () => {if(timer.current){clearTimeout(timer.current);timer.current=null}}
  useEffect(()=>()=>{if(timer.current)clearTimeout(timer.current)},[])
  const reset = () => {cancelTimer();gesture.current=null;setOffset(0);setDragging(false)}
  const interactive = (target: EventTarget) => target instanceof Element && Boolean(target.closest('button,input,textarea,video,audio,[contenteditable="true"],[role="slider"]'))
  const down = (event: PointerEvent<HTMLDivElement>) => {
    if(disabled || event.pointerType === "mouse" || !event.isPrimary || interactive(event.target))return
    cancelTimer()
    const current={id:event.pointerId,x:event.clientX,y:event.clientY,dragging:false,held:false}
    gesture.current=current
    timer.current=setTimeout(()=>{if(gesture.current!==current)return;current.held=true;suppressClick.current=Date.now()+800;onHold()},450)
  }
  const move = (event: PointerEvent<HTMLDivElement>) => {
    const current=gesture.current
    if(!current||current.id!==event.pointerId||current.held)return
    const dx=event.clientX-current.x,dy=event.clientY-current.y
    if(Math.abs(dx)>9||Math.abs(dy)>9)cancelTimer()
    if(!current.dragging&&Math.abs(dy)>12&&Math.abs(dy)>Math.abs(dx)){reset();return}
    if(!current.dragging&&dx < -12&&Math.abs(dx)>Math.abs(dy)*1.4){current.dragging=true;setDragging(true);event.currentTarget.setPointerCapture?.(event.pointerId)}
    if(current.dragging){setOffset(Math.max(-76,Math.min(0,dx)));suppressClick.current=Date.now()+500}
  }
  const up = (event: PointerEvent<HTMLDivElement>) => {
    const current=gesture.current
    if(current?.id===event.pointerId&&current.dragging&&event.clientX-current.x<=-48){suppressClick.current=Date.now()+500;onReply()}
    reset()
  }
  return <div className={cn("touch-pan-y outline-none focus-visible:ring-2 focus-visible:ring-ring/70 [@media(pointer:coarse)]:select-none [-webkit-touch-callout:none]",className)}
    style={{...style,translate:`${offset}px 0`,transition:dragging?"none":"translate 160ms ease-out"}}
    onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={reset} onLostPointerCapture={event=>{if(event.target===event.currentTarget)reset()}}
    onContextMenu={event=>{if(disabled||interactive(event.target))return;event.preventDefault();cancelTimer();suppressClick.current=Date.now()+800;onHold()}}
    onClickCapture={event=>{if(Date.now()<suppressClick.current){event.preventDefault();event.stopPropagation()}}}
    onKeyDown={event=>{if(!disabled&&(event.key==="ContextMenu"||event.shiftKey&&event.key==="F10")){event.preventDefault();onHold()}}}
    data-message-gesture tabIndex={0}>
    {offset < -12 && <span aria-hidden className={cn("pointer-events-none absolute top-1/2 -right-9 grid size-7 -translate-y-1/2 place-items-center rounded-full bg-brand/15 text-brand",offset<=-48&&"bg-brand text-brand-foreground")}><CornerUpLeft className="size-4" /></span>}
    {children}
  </div>
}

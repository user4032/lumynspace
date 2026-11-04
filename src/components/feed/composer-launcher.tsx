"use client"

import type {ReactNode,RefObject} from "react"
import {ImageIcon} from "lucide-react"
import {SparkIcon} from "@/components/icons"
import {Button} from "@/components/ui/button"

export type ComposerStart="text"|"photo"|"glow"
export function ComposerLauncher({avatar,placeholder,photoLabel,glowLabel,glow,allowGlow=true,disabled,uploading,inputRef,onOpen}:{
  avatar:ReactNode;placeholder:string;photoLabel:string;glowLabel:string;glow:boolean;allowGlow?:boolean;disabled:boolean;uploading:boolean
  inputRef:RefObject<HTMLInputElement|null>;onOpen:(action:ComposerStart)=>void
}){
  return <div className="flex w-full items-center gap-3 py-1.5 pr-2 pl-1.5">
    {avatar}
    <button type="button" disabled={disabled} onClick={()=>onOpen("text")} className="min-w-0 flex-1 py-1.5 text-left text-[15px] text-muted-foreground disabled:opacity-50"><span className="block truncate">{placeholder}</span></button>
    <div className="flex shrink-0 items-center gap-1">
      <Button type="button" variant="ghost" size="icon-sm" title={photoLabel} aria-label={photoLabel} disabled={disabled || uploading}
        onClick={()=>{onOpen("photo");inputRef.current?.click()}}><ImageIcon className="size-4"/></Button>
      {allowGlow && <Button type="button" variant="ghost" size="icon-sm" title={glowLabel} aria-label={glowLabel} aria-pressed={glow} disabled={disabled}
        className="text-glow hover:text-glow" onClick={()=>onOpen("glow")}><SparkIcon className="size-4"/></Button>}
    </div>
  </div>
}

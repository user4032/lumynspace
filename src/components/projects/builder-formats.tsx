"use client"

import { toast } from "sonner"
import { BUILD_KINDS,formatBuilderPost,type BuildKind } from "@/lib/builders"
import { ChoiceMenu } from "@/components/ui/choice-menu"
export function BuilderFormats({ text,onChange,disabled }: { text:string;onChange:(text:string)=>void;disabled:boolean }) {
  const selected=Object.entries(BUILD_KINDS).find(([,label])=>text.startsWith(label+"\n\n"))?.[0]
  return <div className="flex flex-wrap items-center gap-2 px-1 text-xs text-muted-foreground"><span>Необов’язковий формат</span>
    <ChoiceMenu label="Формат допису" disabled={disabled} value={selected} options={Object.entries(BUILD_KINDS).map(([value,label])=>({value,label}))} onValueChange={value=>{
      const next=formatBuilderPost(text,value as BuildKind)
      if (next.length>2000) {toast.error("Для заголовка формату потрібно трохи скоротити текст");return}
      onChange(next)
    }}/>
  </div>
}

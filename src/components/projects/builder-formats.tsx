"use client"

import { toast } from "sonner"
import { BUILD_KINDS,formatBuilderPost,type BuildKind } from "@/lib/builders"
export function BuilderFormats({ text,onChange,disabled }: { text:string;onChange:(text:string)=>void;disabled:boolean }) {
  return <label className="flex items-center gap-2 px-1 text-xs text-muted-foreground">Необов’язковий формат
    <select aria-label="Формат допису" disabled={disabled} value="" className="max-w-48 rounded-md border bg-background px-2 py-1.5 text-xs" onChange={event=>{
      const next=formatBuilderPost(text,event.target.value as BuildKind)
      if (next.length>2000) {toast.error("Для заголовка формату потрібно трохи скоротити текст");return}
      onChange(next)
    }}>
      <option value="" disabled>Обрати…</option>{Object.entries(BUILD_KINDS).map(([key,label])=><option key={key} value={key}>{label}</option>)}
    </select>
  </label>
}

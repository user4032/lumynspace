"use client"

import { useEffect, useRef, useState } from "react"
import { RichText } from "@/components/feed/rich-text"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"

export function ProfileBio({ text, name }: { text: string; name: string }) {
  const summary = useRef<HTMLDivElement>(null)
  const [clipped, setClipped] = useState(false)
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const node = summary.current
    if (!node) return
    const measure = () => setClipped(node.scrollHeight > node.clientHeight + 1)
    measure()
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null
    observer?.observe(node)
    window.addEventListener("resize", measure)
    return () => { observer?.disconnect(); window.removeEventListener("resize", measure) }
  }, [text])
  return <div className="profile-bio mt-3 min-w-0 text-[15px] leading-relaxed">
    <div ref={summary} className="profile-bio-summary"><RichText text={text} /></div>
    {clipped && <button type="button" aria-haspopup="dialog" onClick={() => setOpen(true)} className="mt-1 rounded text-sm font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring">Прочитати більше</button>}
    <Dialog open={open} onOpenChange={setOpen}><DialogContent className="sm:max-w-lg motion-reduce:animate-none"><DialogHeader><DialogTitle className="wrap-anywhere pr-6">Про {name}</DialogTitle><DialogDescription>Повний опис профілю</DialogDescription></DialogHeader><div className="profile-bio max-h-[60dvh] overflow-y-auto overscroll-contain text-[15px] leading-relaxed"><RichText text={text} /></div></DialogContent></Dialog>
  </div>
}

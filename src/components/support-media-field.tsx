"use client"

import { useEffect, useRef, useState } from "react"
import Image from "next/image"
import { AnimatePresence, motion, useReducedMotion } from "framer-motion"
import { FileImage, FileVideo, Music2, Paperclip, Upload, X } from "lucide-react"
import { SUPPORT_MEDIA, SUPPORT_MEDIA_ACCEPT, SUPPORT_MEDIA_HELP, formatSupportBytes } from "@/lib/support-media"
import { cn } from "@/lib/utils"
import { Button } from "./ui/button"

export type SupportMediaItem = { id: string; file: File }

function Preview({ file }: { file: File }) {
  const [url, setUrl] = useState(""), [failed, setFailed] = useState(false)
  const image = /\.(jpe?g|png|gif|webp|avif|heic|heif)$/i.test(file.name), video = /\.(mp4|mov|webm)$/i.test(file.name)
  useEffect(() => {
    let cancelled = false
    const next = window.URL.createObjectURL(file)
    queueMicrotask(() => { if (!cancelled) setUrl(next) })
    return () => { cancelled = true; window.URL.revokeObjectURL(next) }
  }, [file])
  const Icon = image ? FileImage : video ? FileVideo : Music2
  return <div className="relative flex min-h-28 items-center justify-center overflow-hidden rounded-xl bg-muted/60">
    {url && !failed ? image ? <Image src={url} unoptimized width={320} height={180} alt={file.name} onError={() => setFailed(true)} className="h-36 w-full object-cover" />
      : video ? <video src={url} controls playsInline preload="metadata" aria-label={`Перегляд ${file.name}`} onError={() => setFailed(true)} className="h-36 w-full bg-black object-contain" />
        : <div className="flex w-full min-w-0 flex-col items-center gap-3 px-3 py-4"><Music2 className="size-6 text-muted-foreground" /><audio src={url} controls preload="metadata" aria-label={`Прослухати ${file.name}`} onError={() => setFailed(true)} className="h-9 w-full min-w-0" /></div>
      : <div className="flex flex-col items-center gap-2 p-4 text-center text-muted-foreground"><Icon className="size-7" />{failed && <span className="text-xs">Без прев’ю — файл буде прикріплено</span>}</div>}
  </div>
}

export function SupportMediaField({ items, error, pending, onAdd, onRemove }: {
  items: SupportMediaItem[]; error: string; pending: boolean; onAdd: (files: File[]) => void; onRemove: (id: string) => void
}) {
  const input = useRef<HTMLInputElement>(null), depth = useRef(0)
  const [dragging, setDragging] = useState(false), reduce = useReducedMotion()
  const bytes = items.reduce((sum, item) => sum + item.file.size, 0)
  const transition = { duration: reduce ? 0 : 0.2, ease: "easeOut" as const }
  return <div className={cn("rounded-2xl border border-dashed p-4 transition-[background-color,border-color] motion-reduce:transition-none", dragging ? "border-brand bg-brand/10" : "border-border bg-muted/20")}
    onDragEnter={event => { event.preventDefault(); if (!pending && event.dataTransfer.types.includes("Files")) { depth.current++; setDragging(true) } }} onDragOver={event => event.preventDefault()}
    onDragLeave={event => { event.preventDefault(); depth.current = Math.max(0, depth.current - 1); if (!depth.current) setDragging(false) }}
    onDrop={event => { event.preventDefault(); depth.current = 0; setDragging(false); if (!pending) onAdd([...event.dataTransfer.files]) }}>
    <input ref={input} type="file" accept={SUPPORT_MEDIA_ACCEPT} multiple hidden aria-label="Додати медіафайли до звернення" onChange={event => { onAdd([...event.target.files ?? []]); event.target.value = "" }} />
    <div className="flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-3"><span className="grid size-9 place-items-center rounded-xl bg-background text-muted-foreground"><Upload className="size-4" /></span><div><p className="text-sm font-medium">Медіафайли · необов’язково</p><p className="mt-0.5 text-xs text-muted-foreground">Перетягніть файли сюди або вставте скриншот у повідомлення.</p></div></div><Button type="button" variant="outline" size="sm" className="rounded-full" disabled={pending || items.length >= SUPPORT_MEDIA.maxFiles} title={SUPPORT_MEDIA_HELP} onClick={() => input.current?.click()}><Paperclip className="size-4" />Додати файли</Button></div>
    <p className="mt-3 text-xs text-muted-foreground">{SUPPORT_MEDIA_HELP}</p>
    <motion.ul layout={reduce ? false : "position"} className={cn("grid gap-3 sm:grid-cols-2 lg:grid-cols-3", items.length > 0 && "mt-4")} aria-label="Вкладення до звернення"><AnimatePresence initial={false}>
      {items.map(item => <motion.li layout={reduce ? false : "position"} key={item.id} initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: reduce ? 1 : 0.95 }} transition={transition} className="relative min-w-0 rounded-2xl border bg-background p-2">
        <Preview file={item.file} /><div className="px-1 pt-2 pb-1"><p className="truncate text-xs font-medium">{item.file.name}</p><p className="mt-0.5 text-[11px] text-muted-foreground">{formatSupportBytes(item.file.size)}</p></div>
        <Button type="button" variant="ghost" size="icon-sm" disabled={pending} className="absolute top-3 right-3 rounded-full border border-white/20 bg-black/70 text-white hover:bg-black/90 hover:text-white" aria-label={`Прибрати ${item.file.name}`} title="Прибрати вкладення" onClick={() => onRemove(item.id)}><X className="size-3.5" /></Button>
      </motion.li>)}
    </AnimatePresence></motion.ul>
    {items.length > 0 && <div className="mt-3"><div className="flex justify-between text-xs text-muted-foreground"><span>{items.length}/{SUPPORT_MEDIA.maxFiles} файлів</span><span>{formatSupportBytes(bytes)} / 12 МБ</span></div><div className="mt-2 h-1 overflow-hidden rounded-full bg-muted"><motion.div aria-hidden="true" animate={{ width: `${bytes / SUPPORT_MEDIA.maxTotalBytes * 100}%` }} transition={transition} className="h-full rounded-full bg-brand/60" /></div></div>}
    {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
  </div>
}

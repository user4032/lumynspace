"use client"

import { useId, useState } from "react"
import { FileText, Plus, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { POST_TEMPLATES, applyPostTemplate, readPostTemplates, type PostTemplate } from "@/lib/post-templates"
import { useMe } from "@/lib/viewer-store"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"

export function BuilderFormats({ text, onChange, disabled }: { text: string; onChange: (text: string) => void; disabled: boolean }) {
  const me = useMe()
  const id = useId()
  const [open, setOpen] = useState(false)
  const [custom, setCustom] = useState<PostTemplate[]>([])
  const [selected, setSelected] = useState<PostTemplate>(POST_TEMPLATES[0])
  const [name, setName] = useState(POST_TEMPLATES[0].name)
  const [body, setBody] = useState(POST_TEMPLATES[0].body)
  const storageKey = `lumyn:post-templates:${me.id}`
  const persist = (rows: PostTemplate[]) => { try { localStorage.setItem(storageKey, JSON.stringify(rows)); setCustom(rows); return true } catch { toast.error("Браузер не дозволив зберегти шаблон"); return false } }
  const choose = (template: PostTemplate) => { setSelected(template); setName(template.name); setBody(template.body) }
  const save = () => {
    if (!name.trim() || !body.trim()) { toast.error("Вкажіть назву та текст шаблону"); return }
    const existing = custom.some(row => row.id === selected.id)
    if (!existing && custom.length >= 8) { toast.error("Можна зберегти до 8 власних шаблонів"); return }
    const row = { id: existing ? selected.id : crypto.randomUUID(), name: name.trim(), body }
    if (persist(existing ? custom.map(value => value.id === row.id ? row : value) : [...custom, row])) { choose(row); toast.success("Шаблон збережено на цьому пристрої") }
  }
  return <><button type="button" disabled={disabled} onClick={() => { try { setCustom(readPostTemplates(localStorage.getItem(storageKey))) } catch { setCustom([]) }; setOpen(true) }} className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-40"><FileText className="size-3.5"/>Шаблони допису</button>
    <Dialog open={open} onOpenChange={setOpen}><DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-xl"><DialogHeader><DialogTitle>Шаблони допису</DialogTitle><DialogDescription>Виберіть структуру або створіть власну. Позначка {"{text}"} вставить ваш поточний текст.</DialogDescription></DialogHeader>
      <div className="flex flex-wrap gap-1.5">{[...POST_TEMPLATES, ...custom].map(template => <button key={template.id} type="button" aria-pressed={selected.id === template.id} onClick={() => choose(template)} className={`rounded-lg px-3 py-2 text-xs ${selected.id === template.id ? "bg-foreground text-background" : "bg-muted text-muted-foreground"}`}>{template.name}</button>)}<button type="button" aria-label="Новий шаблон" onClick={() => choose({ id: "new", name: "", body: "{text}" })} className="rounded-lg bg-muted px-2"><Plus className="size-4"/></button></div>
      <div className="space-y-1.5 text-sm"><label htmlFor={`${id}-name`}>Назва шаблону</label><input id={`${id}-name`} maxLength={60} value={name} onChange={event => setName(event.target.value)} className="w-full rounded-lg border bg-background px-3 py-2"/></div>
      <div className="space-y-1.5 text-sm"><label htmlFor={`${id}-body`}>Структура</label><textarea id={`${id}-body`} maxLength={2000} rows={9} value={body} onChange={event => setBody(event.target.value)} className="w-full resize-y rounded-lg border bg-background px-3 py-2 text-sm"/></div>
      <p className="text-xs text-muted-foreground">Власні шаблони зберігаються для цього акаунта лише в цьому браузері. Застосування збереже написаний текст.</p>
      <DialogFooter className="gap-2"><Button type="button" variant="ghost" onClick={save}>Зберегти власний</Button>{custom.some(row => row.id === selected.id) && <Button type="button" variant="ghost" size="icon" aria-label="Видалити шаблон" onClick={() => { if (persist(custom.filter(row => row.id !== selected.id))) choose(POST_TEMPLATES[0]) }}><Trash2/></Button>}<Button type="button" disabled={disabled || !body.trim()} onClick={() => { try { onChange(applyPostTemplate(body, text)); setOpen(false) } catch (cause) { toast.error((cause as Error).message) } }}>Застосувати</Button></DialogFooter>
    </DialogContent></Dialog></>
}

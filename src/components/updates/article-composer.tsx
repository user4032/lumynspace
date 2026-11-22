"use client"

import { useEffect, useRef, useState, type KeyboardEvent } from "react"
import { Bold, Braces, Code2, Eye, Heading2, Heading3, HelpCircle, ImagePlus, Italic, Link2, List, ListChecks, ListOrdered, Loader2, Minus, PenLine, Quote, Strikethrough, Table2, Underline, EyeOff, type LucideIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { FormattedTextarea } from "@/components/post-text-editor"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { ArticleBody } from "./article-body"
import { RichText } from "@/components/feed/rich-text"
import { ArticleTableBuilder } from "./article-table-builder"
import { articleImageMarkdown, formatInline, formatLines, insertArticleBlock, MAX_ARTICLE_LENGTH, serializeArticleTable, tableAtSelection, type ArticleTable, type InlineFormat, type LineFormat, type TextEdit } from "@/lib/article-editor"
import { uploadImage } from "@/lib/storage"

const inlineTools: { kind: InlineFormat; label: string; icon: LucideIcon; shortcut?: string }[] = [
  { kind: "bold", label: "Жирний", icon: Bold, shortcut: "Ctrl/⌘ B" },
  { kind: "italic", label: "Курсив", icon: Italic, shortcut: "Ctrl/⌘ I" },
  { kind: "underline", label: "Підкреслений", icon: Underline, shortcut: "Ctrl/⌘ U" },
  { kind: "strike", label: "Закреслений", icon: Strikethrough },
  { kind: "spoiler", label: "Спойлер", icon: EyeOff, shortcut: "Ctrl/⌘ Shift S" },
  { kind: "code", label: "Моноширинний", icon: Code2 },
]
const lineTools: { kind: LineFormat; label: string; icon: LucideIcon }[] = [
  { kind: "heading", label: "Заголовок", icon: Heading2 }, { kind: "subheading", label: "Підзаголовок", icon: Heading3 },
  { kind: "quote", label: "Цитата", icon: Quote }, { kind: "bullet", label: "Список", icon: List },
  { kind: "ordered", label: "Нумерований список", icon: ListOrdered }, { kind: "checklist", label: "Чекліст", icon: ListChecks },
]

function EditorTool({ label, icon: Icon, onClick, shortcut, disabled }: { label: string; icon: LucideIcon; onClick: () => void; shortcut?: string; disabled: boolean }) {
  return <Button type="button" variant="ghost" size="icon-sm" disabled={disabled} aria-label={label} title={shortcut ? `${label} (${shortcut})` : label} onMouseDown={(event) => event.preventDefault()} onClick={onClick}><Icon /></Button>
}

export function ArticleComposer({ content, onChange, title, summary, categoryLabel, disabled = false, onUploadingChange }: {
  content: string; onChange: (text: string) => void; title: string; summary: string; categoryLabel: string; disabled?: boolean; onUploadingChange?: (busy: boolean) => void
}) {
  const textRef = useRef<HTMLTextAreaElement>(null)
  const selection = useRef({ start: 0, end: 0 })
  const [preview, setPreview] = useState(false)
  const [help, setHelp] = useState(false)
  const [error, setError] = useState("")
  const [link, setLink] = useState<{ label: string; url: string } | null>(null)
  const [table, setTable] = useState<{ initial?: ArticleTable; start: number; end: number } | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const mounted = useRef(true), uploadingRef = useRef(false)
  const uploadEpoch = useRef(0)
  const [uploading, setUploading] = useState(false)
  const locked = disabled || uploading
  useEffect(() => {
    mounted.current = true
    const epoch = uploadEpoch.current
    queueMicrotask(() => { if (mounted.current && uploadEpoch.current === epoch) { setUploading(false); onUploadingChange?.(false) } })
    return () => { mounted.current = false; uploadEpoch.current = epoch + 1; uploadingRef.current = false; onUploadingChange?.(false) }
  }, [onUploadingChange])
  async function addPhotos(files: File[]) {
    if (disabled || uploadingRef.current || !files.length) return
    if (files.length > 8) { setError("Можна додати до 8 фото за один раз"); return }
    if (files.some(file => !["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024)) { setError("Додайте JPG, PNG або WebP до 5 МБ кожен"); return }
    const { end } = remember()
    const epoch = uploadEpoch.current
    uploadingRef.current = true; setUploading(true); onUploadingChange?.(true); setError("")
    const blocks: string[] = [], failures: string[] = []
    try {
      for (const file of files) {
        const result = await uploadImage("community-media", file)
        if (!mounted.current || epoch !== uploadEpoch.current) return
        if (result.ok) blocks.push(articleImageMarkdown(result.url, file.name.replace(/\.[^.]+$/, "")))
        else failures.push(`${file.name}: ${result.error}`)
      }
      if (blocks.length) { setPreview(false); apply(insertArticleBlock(content, end, end, blocks.join("\n\n"))) }
      if (failures.length) setError(failures.join(". "))
    } catch { if (mounted.current && epoch === uploadEpoch.current) { if (blocks.length) apply(insertArticleBlock(content, end, end, blocks.join("\n\n"))); setError("Не всі фото вдалося додати. Перевірте з’єднання та повторіть") } }
    finally { if (epoch === uploadEpoch.current) { uploadingRef.current = false; if (mounted.current) { setUploading(false); onUploadingChange?.(false) } } }
  }

  function remember() {
    const field = textRef.current
    if (field) selection.current = { start: field.selectionStart, end: field.selectionEnd }
    return selection.current
  }
  function apply(edit: TextEdit) {
    if (edit.text.length > MAX_ARTICLE_LENGTH) { setError("Текст із форматуванням перевищує 50 000 символів."); return false }
    setError("")
    onChange(edit.text)
    selection.current = { start: edit.start, end: edit.end }
    requestAnimationFrame(() => { textRef.current?.focus(); textRef.current?.setSelectionRange(edit.start, edit.end) })
    return true
  }
  function inline(kind: InlineFormat) { const { start, end } = remember(); apply(formatInline(content, start, end, kind)) }
  function lines(kind: LineFormat) { const { start, end } = remember(); apply(formatLines(content, start, end, kind)) }
  function openLink() { const { start, end } = remember(); setLink({ label: content.slice(start, end) || "Посилання", url: "https://" }); setError("") }
  function openTable() {
    setError("")
    const { start, end } = remember()
    const existing = tableAtSelection(content, start, end)
    setTable(existing ? { initial: existing.table, start: existing.start, end: existing.end } : { start, end })
  }
  function codeBlock() {
    const { start, end } = remember()
    const code = content.slice(start, end) || "Ваш код тут"
    const fence = "`".repeat(Math.max(3, ...Array.from(code.matchAll(/`+/g), (m) => m[0].length + 1)))
    apply(insertArticleBlock(content, start, end, `${fence}text\n${code}\n${fence}`))
  }
  function shortcut(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (!(event.ctrlKey || event.metaKey) || event.altKey) return
    const key = event.key.toLowerCase()
    const code = event.code
    if (event.shiftKey && (key === "s" || code === "KeyS")) { event.preventDefault(); inline("spoiler"); return }
    if (event.shiftKey) return
    const kind = code === "KeyB" ? "bold" : code === "KeyI" ? "italic" : code === "KeyU" ? "underline" : null
    if (kind) { event.preventDefault(); inline(kind) }
    else if (code === "KeyK") { event.preventDefault(); openLink() }
  }

  return <>
    <input ref={fileRef} type="file" multiple accept="image/jpeg,image/png,image/webp" hidden aria-label="Фото до статті" onChange={event => { const files = Array.from(event.target.files ?? []); event.target.value = ""; void addPhotos(files) }} />
    <div className="overflow-hidden rounded-xl border" onDragOver={event => { if (event.dataTransfer.types.includes("Files")) event.preventDefault() }} onDrop={event => { if (event.dataTransfer.files.length) { event.preventDefault(); void addPhotos(Array.from(event.dataTransfer.files)) } }} onPaste={event => { const photos = Array.from(event.clipboardData.files).filter(file => file.type.startsWith("image/")); if (photos.length) { event.preventDefault(); void addPhotos(photos) } }}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-muted/30 p-2"><div className="flex gap-1"><Button type="button" variant={!preview ? "secondary" : "ghost"} size="sm" onClick={() => setPreview(false)} aria-pressed={!preview}><PenLine /> Текст</Button><Button type="button" variant={preview ? "secondary" : "ghost"} size="sm" onClick={() => setPreview(true)} aria-pressed={preview}><Eye /> Перегляд</Button></div><Button type="button" variant="ghost" size="sm" onClick={() => setHelp(!help)} aria-expanded={help}><HelpCircle /> Підказки</Button></div>
      {!preview && <div role="group" aria-label="Форматування статті" className="flex flex-wrap items-center gap-0.5 border-b bg-muted/10 p-2">
        {inlineTools.map(({ kind, label, icon, shortcut }) => <EditorTool key={kind} label={label} icon={icon} onClick={() => inline(kind)} shortcut={shortcut} disabled={locked} />)}<span className="mx-1 h-5 border-l" aria-hidden />
        {lineTools.map(({ kind, label, icon }) => <EditorTool key={kind} label={label} icon={icon} onClick={() => lines(kind)} disabled={locked} />)}<span className="mx-1 h-5 border-l" aria-hidden />
        <EditorTool label="Додати посилання" icon={Link2} onClick={openLink} shortcut="Ctrl/⌘ K" disabled={locked} /><EditorTool label="Блок коду" icon={Braces} onClick={codeBlock} disabled={locked} />
        <EditorTool label="Розділювач" icon={Minus} onClick={() => { const { start, end } = remember(); apply(insertArticleBlock(content, start, end, "---")) }} disabled={locked} />
        <Button type="button" variant="secondary" size="sm" className="ml-1" disabled={locked} onMouseDown={(e) => e.preventDefault()} onClick={openTable}><Table2 /> Таблиця</Button>
        <Button type="button" variant="secondary" size="sm" disabled={locked} onMouseDown={event => event.preventDefault()} onClick={() => { remember(); fileRef.current?.click() }}>{uploading ? <Loader2 className="animate-spin" /> : <ImagePlus />}Фото</Button>
      </div>}
      {help && <div className="border-b bg-brand/5 px-4 py-3 text-xs leading-6 text-muted-foreground"><p>Виділіть текст і натисніть кнопку. Повторне натискання знімає форматування.</p><p className="mt-1 font-mono">**жирний** · _курсив_ · ++підкреслений++ · ~~закреслений~~ · ||спойлер|| · `код`</p><p>## Заголовок · &gt; цитата · - список · 1. нумерований · - [ ] чекліст</p><p>Для зміни таблиці поставте курсор усередину її тексту й натисніть «Таблиця».</p></div>}
      {preview ? <div className="min-h-80 p-5"><p className="mb-4 text-xs text-muted-foreground">Попередній перегляд · {categoryLabel}</p><h2 className="mb-4 text-2xl font-semibold wrap-anywhere">{title || "Заголовок статті"}</h2>{summary && <p className="mb-6 text-muted-foreground wrap-anywhere"><RichText text={summary}/></p>}{content.trim() ? <ArticleBody content={content} /> : <p className="text-sm text-muted-foreground">Додайте текст, щоб побачити його тут.</p>}</div>
        : <><label htmlFor="update-content" className="sr-only">Текст статті</label><FormattedTextarea ref={textRef} id="update-content" disabled={locked} value={content} onValueChange={(value) => { setError(""); onChange(value) }} onSelect={remember} onKeyDown={shortcut} maxLength={MAX_ARTICLE_LENGTH} aria-describedby="update-content-hint" placeholder="Розкажіть, що змінилося. Виділіть текст, щоб додати форматування…" className="min-h-80 resize-y rounded-none border-0 bg-transparent p-5 text-[15px] leading-7 shadow-none focus-visible:ring-inset" /><div id="update-content-hint" className="flex flex-wrap justify-between gap-2 px-5 pb-3 text-xs text-muted-foreground"><span>{uploading ? "Завантажуємо фото…" : "JPG, PNG, WebP до 5 МБ · можна перетягнути або вставити"}</span><span>{content.length}/50 000</span></div></>}
    </div>
    {error && !link && !table && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {table && <ArticleTableBuilder initial={table.initial} error={error} onClose={() => { setTable(null); setError("") }} onInsert={(value) => { if (apply(insertArticleBlock(content, table.start, table.end, serializeArticleTable(value)))) setTable(null) }} />}
    {link && <Dialog open onOpenChange={(open) => { if (!open) { setLink(null); setError("") } }}><DialogContent><DialogHeader><DialogTitle>Додати посилання</DialogTitle><DialogDescription>Читачі побачать назву замість довгої адреси.</DialogDescription></DialogHeader><div className="space-y-3"><label className="block space-y-1 text-sm"><span>Текст посилання</span><Input value={link.label} onChange={(e) => setLink({ ...link, label: e.target.value })} maxLength={500} /></label><label className="block space-y-1 text-sm"><span>Адреса</span><Input type="url" value={link.url} placeholder="https://example.com" onChange={(e) => { setLink({ ...link, url: e.target.value }); setError("") }} maxLength={2000} /></label>{error && <p role="alert" className="text-sm text-destructive">{error}</p>}</div><DialogFooter><Button type="button" variant="outline" onClick={() => { setLink(null); setError("") }}>Скасувати</Button><Button type="button" variant="brand" onClick={() => {
      const url = link.url.trim()
      try { if (!["https:", "http:", "mailto:", "tel:"].includes(new URL(url).protocol)) throw new Error() } catch { setError("Вкажіть коректне посилання: https://, http://, mailto: або tel:."); return }
      const label = link.label.trim().replace(/([\\\[\]])/g, "\\$1") || url
      const { start, end } = selection.current
      const replacement = `[${label}](${url.replace(/\s/g, "%20").replace(/\(/g, "%28").replace(/\)/g, "%29")})`
      if (apply({ text: content.slice(0, start) + replacement + content.slice(end), start: start + replacement.length, end: start + replacement.length })) setLink(null)
    }}>Вставити</Button></DialogFooter></DialogContent></Dialog>}
  </>
}

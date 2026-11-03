"use client"

import { useState } from "react"
import { ArrowDown, ArrowRight, Minus, Plus, Table2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { importTableTsv, MAX_TABLE_COLUMNS, MAX_TABLE_ROWS, type ArticleTable, type TableAlignment } from "@/lib/article-editor"

export function ArticleTableBuilder({ initial, onInsert, onClose, error }: { initial?: ArticleTable; onInsert: (table: ArticleTable) => void; onClose: () => void; error?: string }) {
  const [table, setTable] = useState<ArticleTable>(initial ?? { headers: ["Можливість", "Що змінилося", "Стан"], rows: [["", "", ""], ["", "", ""]], align: ["left", "left", "left"] })
  const [tsv, setTsv] = useState("")
  const [importError, setImportError] = useState("")
  function edit(row: number, col: number, value: string) {
    setTable((current) => row < 0 ? { ...current, headers: current.headers.map((cell, i) => i === col ? value : cell) } : { ...current, rows: current.rows.map((cells, i) => i === row ? cells.map((cell, j) => j === col ? value : cell) : cells) })
  }
  return <Dialog open onOpenChange={(open) => { if (!open) onClose() }}>
    <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-3xl">
      <DialogHeader><DialogTitle className="flex items-center gap-2"><Table2 className="size-4 text-brand" /> {initial ? "Редагувати таблицю" : "Додати таблицю"}</DialogTitle><DialogDescription>Заповніть клітинки. Жирний текст, посилання й інше форматування працюють і в таблиці.</DialogDescription></DialogHeader>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" disabled={table.headers.length >= MAX_TABLE_COLUMNS} onClick={() => setTable((t) => ({ headers: [...t.headers, `Колонка ${t.headers.length + 1}`], rows: t.rows.map((row) => [...row, ""]), align: [...t.align, "left"] }))}><Plus /> Колонка <ArrowRight className="size-3" /></Button>
        <Button type="button" variant="outline" size="sm" disabled={table.rows.length >= MAX_TABLE_ROWS} onClick={() => setTable((t) => ({ ...t, rows: [...t.rows, t.headers.map(() => "")] }))}><Plus /> Рядок <ArrowDown className="size-3" /></Button>
        <span className="ml-auto self-center text-xs text-muted-foreground">{table.headers.length}/{MAX_TABLE_COLUMNS} колонок · {table.rows.length}/{MAX_TABLE_ROWS} рядків</span>
      </div>
      <div className="max-h-96 overflow-auto rounded-xl border">
        <table className="w-full border-collapse text-sm">
          <thead className="bg-brand/5"><tr>{table.headers.map((header, col) => <th key={col} scope="col" className="min-w-36 border-r border-b p-2 align-top font-normal last:border-r-0">
            <Input value={header} maxLength={500} onChange={(e) => edit(-1, col, e.target.value)} aria-label={`Заголовок колонки ${col + 1}`} className="bg-background font-medium" />
            <div className="mt-2 flex items-center gap-1"><select aria-label={`Вирівнювання колонки ${col + 1}`} value={table.align[col]} onChange={(e) => setTable((t) => ({ ...t, align: t.align.map((a, i) => i === col ? e.target.value as TableAlignment : a) }))} className="h-7 min-w-0 flex-1 rounded border bg-background px-1 text-xs"><option value="left">Ліворуч</option><option value="center">По центру</option><option value="right">Праворуч</option></select><Button type="button" variant="ghost" size="icon-xs" aria-label={`Видалити колонку ${col + 1}`} disabled={table.headers.length <= 1} onClick={() => setTable((t) => ({ headers: t.headers.filter((_, i) => i !== col), rows: t.rows.map((row) => row.filter((_, i) => i !== col)), align: t.align.filter((_, i) => i !== col) }))}><Minus /></Button></div>
          </th>)}<th className="w-8 border-b" aria-label="Дії з рядками" /></tr></thead>
          <tbody>{table.rows.map((row, i) => <tr key={i} className="even:bg-muted/25">{row.map((value, j) => <td key={j} className="border-r border-b p-2"><Input value={value} maxLength={1000} onChange={(e) => edit(i, j, e.target.value)} aria-label={`Рядок ${i + 1}, колонка ${j + 1}`} placeholder="Текст…" style={{ textAlign: table.align[j] }} className="bg-background" /></td>)}<td className="border-b p-1"><Button type="button" variant="ghost" size="icon-xs" aria-label={`Видалити рядок ${i + 1}`} disabled={table.rows.length <= 1} onClick={() => setTable((t) => ({ ...t, rows: t.rows.filter((_, j) => i !== j) }))}><Minus /></Button></td></tr>)}</tbody>
        </table>
      </div>
      <details className="rounded-lg bg-muted/30 p-3 text-sm"><summary className="cursor-pointer font-medium">Вставити дані з Excel або Google Sheets</summary><p className="mt-2 text-xs text-muted-foreground">Скопіюйте клітинки разом із заголовками. Перший рядок стане шапкою таблиці.</p><Textarea aria-label="Дані таблиці з буфера" value={tsv} onChange={(e) => { setTsv(e.target.value); setImportError("") }} className="mt-3 max-h-40" rows={3} maxLength={30000} placeholder="Вставте скопійовані клітинки сюди…" /><Button type="button" variant="outline" size="sm" className="mt-2" onClick={() => { const imported = importTableTsv(tsv); if (imported) { setTable(imported); setImportError("") } else setImportError("Потрібно 2–8 колонок і заголовок із 1–20 рядками даних, розділеними табуляціями.") }}>Заповнити таблицю</Button>{importError && <p role="alert" className="mt-2 text-xs text-destructive">{importError}</p>}</details>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <DialogFooter><Button type="button" variant="outline" onClick={onClose}>Скасувати</Button><Button type="button" variant="brand" onClick={() => onInsert(table)}><Table2 /> {initial ? "Оновити таблицю" : "Вставити таблицю"}</Button></DialogFooter>
    </DialogContent>
  </Dialog>
}

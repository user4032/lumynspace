"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import { validSchedule } from "@/lib/publication-drafts"

function localTime(date: Date) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}
export function ScheduleDialog({ open, onOpenChange, onSchedule, pending, initial }: { open: boolean; onOpenChange: (value: boolean) => void; onSchedule: (iso: string, timezone: string) => Promise<boolean>; pending: boolean; initial?: string | null }) {
  const [time, setTime] = useState(() => localTime(initial ? new Date(initial) : new Date(Date.now() + 3600000)))
  const [error, setError] = useState("")
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"
  return <Dialog open={open} onOpenChange={value => { if (!pending) onOpenChange(value) }}><DialogContent>
    <DialogTitle>Запланувати допис</DialogTitle>
    <DialogDescription>Опублікуємо з точністю до хвилини, навіть коли додаток закритий.</DialogDescription>
    <form className="space-y-4" onSubmit={async event => {
      event.preventDefault()
      const date = new Date(time)
      if (!Number.isFinite(date.getTime()) || !validSchedule(date.toISOString())) { setError("Виберіть час від 2 хвилин до 90 днів уперед"); return }
      setError("")
      if (await onSchedule(date.toISOString(), timezone)) onOpenChange(false)
    }}>
      <label className="block space-y-2 text-sm"><span>Дата й час</span><input required type="datetime-local" value={time} disabled={pending} onChange={event => setTime(event.target.value)} className="block min-h-11 w-full rounded-lg border bg-background px-3" /></label>
      <p className="text-xs text-muted-foreground">Часовий пояс: {timezone}. Якщо сервер буде недоступний, допис вийде після відновлення роботи.</p>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button className="w-full" disabled={pending}>{pending ? "Зберігаємо…" : "Запланувати"}</Button>
    </form>
  </DialogContent></Dialog>
}

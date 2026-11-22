"use client"

import { Clock3, RotateCw, X } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Hint } from "@/components/ui/tooltip"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { chatSearchPreview } from "@/lib/chat-message-tools"
import { useChatOutbox } from "./chat-outbox-provider"

export function ChatOutboxDialog() {
  const outbox = useChatOutbox()
  const [open, setOpen] = useState(false)
  if (!outbox) return null
  const run = (action: Promise<void>) => { void action.catch(() => toast.error("Не вдалося оновити чергу")) }
  return <>
    {outbox.items.length > 0 && <Button variant="ghost" size="sm" className="mx-3 mb-2 justify-start text-xs" onClick={() => setOpen(true)}><Clock3/>Черга надсилання · {outbox.items.length}</Button>}
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="flex max-h-[80dvh] flex-col overflow-hidden rounded-2xl p-4 sm:max-w-md">
        <DialogHeader className="pr-8"><DialogTitle>Черга надсилання</DialogTitle><DialogDescription>Збережено на цьому пристрої. Надсилаємо, коли Lumyn відкритий і є інтернет.</DialogDescription></DialogHeader>
        <div className="min-h-0 space-y-2 overflow-y-auto">
          {!outbox.items.length && <p className="py-8 text-center text-sm text-muted-foreground">Усе надіслано</p>}
          {outbox.items.map(item => <div key={item.id} className="rounded-xl border p-3">
            <p className="line-clamp-3 break-words text-sm">{chatSearchPreview(item.content) || [...item.files.map(file => file.name), ...item.attachments.map(file => file.name)].join(", ") || "Вкладення"}</p>
            <div className="mt-2 flex items-center justify-between gap-2">
              <span className="text-xs text-muted-foreground">{item.status === "failed" ? "Не надіслано" : item.status === "sending" ? "Надсилаємо…" : outbox.online ? "У черзі" : "Очікує з’єднання"}</span>
              {item.status !== "sending" && <span className="flex shrink-0 gap-1">
                <Hint content="Повторити надсилання"><Button variant="ghost" size="icon-sm" aria-label="Повторити надсилання" onClick={() => run(outbox.retry(item.id))}><RotateCw/></Button></Hint>
                <Hint content="Прибрати з черги"><Button variant="ghost" size="icon-sm" aria-label="Прибрати з черги" onClick={() => run(outbox.cancel(item.id).then(() => setOpen(false)))}><X/></Button></Hint>
              </span>}
            </div>
          </div>)}
        </div>
      </DialogContent>
    </Dialog>
  </>
}

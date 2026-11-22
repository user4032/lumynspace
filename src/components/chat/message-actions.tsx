"use client"

import { Bookmark, Copy, CornerUpLeft, Forward, ListChecks, Pencil, Pin, PinOff, RotateCw, Trash2, X } from "lucide-react"
import { toast } from "sonner"
import type { Message } from "@/types"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { EmojiPicker } from "@/components/ui/emoji-picker"
import { formatFullDate } from "@/lib/format"
import { useI18n } from "@/lib/i18n/context"

export function MessageActions({message,canEdit,canDelete,onClose,onReply,onEdit,onDelete,onReact,canPin=false,pinned=false,onPin,onSave,onRetry,onCancelPending,onSelect,onForward}:{message:Message|null;canEdit:boolean;canDelete:boolean;onClose:()=>void;onReply:()=>void;onEdit:()=>void;onDelete:()=>void;onReact:(emoji:string)=>void;canPin?:boolean;pinned?:boolean;onPin?:()=>void;onSave?:()=>void;onRetry?:()=>void;onCancelPending?:()=>void;onSelect?:()=>void;onForward?:()=>void}) {
  const {t,locale}=useI18n()
  const run=(action:()=>void)=>{onClose();action()}
  return <Dialog open={Boolean(message)} onOpenChange={open=>{if(!open)onClose()}}>
    <DialogContent showCloseButton className="max-h-[85dvh] max-w-[min(360px,calc(100%-2rem))] gap-2 overflow-y-auto rounded-3xl bg-popover/95 p-3 backdrop-blur-xl sm:max-w-sm">
      <DialogHeader className="px-2 pt-2 pr-9"><DialogTitle className="text-base">Дії з повідомленням</DialogTitle><DialogDescription className="text-xs">{message?formatFullDate(message.editedAt||message.createdAt,locale):""}{message?.editedAt?` · ${t("chat.edited")}`:""}</DialogDescription></DialogHeader>
      {!message?.delivery && <div className="my-2 flex items-center justify-between gap-1 rounded-2xl bg-muted/60 p-1.5" aria-label="Реакції">
        {["👍","❤️","😂","🔥","😢","🎉"].map(emoji=><button type="button" key={emoji} aria-label={`${t("chat.react")} ${emoji}`} onClick={()=>run(()=>onReact(emoji))} className="grid size-8 shrink-0 place-items-center rounded-full text-2xl transition-transform hover:scale-110 active:scale-90 motion-reduce:transition-none sm:size-9">{emoji}</button>)}
        <EmojiPicker onPick={emoji=>run(()=>onReact(emoji))} />
      </div>}
      <div className="flex flex-col gap-1">
        {!message?.delivery && <Button variant="ghost" className="h-11 justify-start rounded-xl" onClick={()=>run(onReply)}><CornerUpLeft />{t("chat.reply")}</Button>}
        {message?.delivery && <p className="px-3 py-2 text-xs text-muted-foreground">{message.delivery === "failed" ? message.deliveryError || "Не вдалося надіслати повідомлення" : message.delivery === "sending" ? "Надсилання триває" : "Надішлемо, коли з’явиться інтернет і Lumyn буде відкритий"}</p>}
        {message?.delivery && message.delivery !== "sending" && onRetry && <Button variant="ghost" className="h-11 justify-start rounded-xl" onClick={()=>run(onRetry)}><RotateCw/>Повторити надсилання</Button>}
        {message?.delivery && message.delivery !== "sending" && onCancelPending && <Button variant="ghost" className="h-11 justify-start rounded-xl" onClick={()=>run(onCancelPending)}><X/>Скасувати надсилання</Button>}
        {message?.content && <Button variant="ghost" className="h-11 justify-start rounded-xl" onClick={()=>{const text=message.content;onClose();if(!navigator.clipboard){toast.error("Копіювання недоступне у цьому браузері.");return}void navigator.clipboard.writeText(text).then(()=>toast.success("Текст скопійовано")).catch(()=>toast.error("Не вдалося скопіювати текст."))}}><Copy />Копіювати</Button>}
        {canEdit&&<Button variant="ghost" className="h-11 justify-start rounded-xl" onClick={()=>run(onEdit)}><Pencil />{t("chat.edit")}</Button>}
        {!message?.delivery && onSave && <Button variant="ghost" className="h-11 justify-start rounded-xl" onClick={()=>run(onSave)}><Bookmark/>Зберегти для себе</Button>}
        {!message?.delivery && onForward && <Button variant="ghost" className="h-11 justify-start rounded-xl" onClick={()=>run(onForward)}><Forward/>Переслати</Button>}
        {!message?.delivery && onSelect && <Button variant="ghost" className="h-11 justify-start rounded-xl" onClick={()=>run(onSelect)}><ListChecks/>Вибрати повідомлення</Button>}
        {!message?.delivery && canPin && onPin && <Button variant="ghost" className="h-11 justify-start rounded-xl" onClick={()=>run(onPin)}>{pinned ? <PinOff/> : <Pin/>}{pinned ? "Відкріпити" : "Закріпити для всіх"}</Button>}
        {canDelete&&<Button variant="ghost" className="h-11 justify-start rounded-xl text-destructive hover:text-destructive" onClick={()=>{onClose();setTimeout(onDelete,0)}}><Trash2 />{t("chat.delete")}</Button>}
      </div>
    </DialogContent>
  </Dialog>
}

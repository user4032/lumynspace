"use client"

import type { RefObject } from "react"
import { Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription,DialogFooter } from "@/components/ui/dialog"

export function PostDeleteDialog({ open,onOpenChange,onConfirm,pending,error,title,description,cancelLabel,deleteLabel,returnFocusRef }: {
  open:boolean
  onOpenChange:(open:boolean)=>void
  onConfirm:()=>void
  pending:boolean
  error:string
  title:string
  description:string
  cancelLabel:string
  deleteLabel:string
  returnFocusRef?:RefObject<HTMLButtonElement|null>
}) {
  return <Dialog open={open} onOpenChange={next=>{if(!pending)onOpenChange(next)}}>
    <DialogContent className="z-[110] sm:max-w-sm" overlayClassName="z-[109]" showCloseButton={!pending}
      onClick={event=>event.stopPropagation()}
      onCloseAutoFocus={event=>{if(returnFocusRef?.current){event.preventDefault();returnFocusRef.current.focus()}}}>
      <DialogHeader><DialogTitle>{title}</DialogTitle><DialogDescription>{description}</DialogDescription></DialogHeader>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <DialogFooter>
        <Button type="button" variant="outline" disabled={pending} onClick={()=>onOpenChange(false)}>{cancelLabel}</Button>
        <Button type="button" variant="destructive" disabled={pending} aria-busy={pending} onClick={onConfirm}>
          {pending && <Loader2 className="size-4 animate-spin"/>}{deleteLabel}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
}

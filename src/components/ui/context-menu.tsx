"use client"

import { ContextMenu as Primitive } from "radix-ui"
import { ChevronRight } from "lucide-react"
import { cn } from "@/lib/utils"
import type { ComponentProps } from "react"

export const ContextMenu=Primitive.Root
export const ContextMenuTrigger=Primitive.Trigger
export const ContextMenuSub=Primitive.Sub
const panel="z-50 min-w-56 overflow-y-auto rounded-xl border bg-popover p-1 text-popover-foreground shadow-[0_8px_30px_rgba(0,0,0,0.2)] outline-none data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 duration-100"
const item="relative flex cursor-default select-none items-center gap-2 rounded-lg px-3 py-2 text-[13px] outline-none focus:bg-accent focus:text-accent-foreground data-[highlighted]:bg-accent data-[disabled]:pointer-events-none data-[disabled]:opacity-40 [&_svg]:size-4 [&_svg]:shrink-0"
export function ContextMenuContent({className,...props}:ComponentProps<typeof Primitive.Content>){return <Primitive.Portal><Primitive.Content className={cn(panel,"max-h-(--radix-context-menu-content-available-height)",className)} {...props}/></Primitive.Portal>}
export function ContextMenuSubContent({className,...props}:ComponentProps<typeof Primitive.SubContent>){return <Primitive.Portal><Primitive.SubContent className={cn(panel,className)} {...props}/></Primitive.Portal>}
export function ContextMenuItem({className,...props}:ComponentProps<typeof Primitive.Item>){return <Primitive.Item className={cn(item,className)} {...props}/>}
export function ContextMenuSubTrigger({className,children,...props}:ComponentProps<typeof Primitive.SubTrigger>){return <Primitive.SubTrigger className={cn(item,className)} {...props}>{children}<ChevronRight className="ml-auto"/></Primitive.SubTrigger>}
export function ContextMenuSeparator(){return <Primitive.Separator className="-mx-1 my-1 h-px bg-border"/>}
export function ContextMenuShortcut({children}:{children:React.ReactNode}){return <span className="ml-auto pl-5 text-[11px] text-muted-foreground">{children}</span>}

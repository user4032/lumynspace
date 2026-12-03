"use client"

import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react"
import Link from "next/link"
import { ChevronDown, ArrowUpRight } from "lucide-react"
import { DraftsNavIcon } from "./navigation-icons"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { useMe } from "@/lib/viewer-store"
import { useUnreadCounts } from "@/hooks/useUnreadCounts"
import { usePathname } from "next/navigation"
import { useT } from "@/lib/i18n/context"
import { navItems, withMyProfile, withBadges, isActive } from "./nav-items"
import { cn } from "@/lib/utils"
import {useDesktopNavigationTrigger, useDesktopNavigation} from "./sidebar-controls"

const groups = [
  { title: "Спілкування", paths: ["/", "/messages", "/notifications", "/bookmarks"] },
  { title: "Створюй і відкривай", paths: ["/projects", "/projects/drafts", "/communities", "/explore", "/clips"] },
  { title: "Твій простір", paths: ["profile", "/settings", "/updates", "/contact#support"] },
]

export function DesktopMenu() {
  const [open,setOpen] = useState(false)
  const content = useRef<HTMLDivElement>(null)
  const openTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const openedByHover = useRef(false)
  const skipRestoreFocus = useRef(false)
  const clearTimers = useCallback(() => {
    if (openTimer.current) clearTimeout(openTimer.current)
    if (closeTimer.current) clearTimeout(closeTimer.current)
    openTimer.current = closeTimer.current = null
  }, [])
  useEffect(() => clearTimers, [clearTimers])
  const changeOpen = (next: boolean) => { clearTimers(); openedByHover.current = false; if (next) skipRestoreFocus.current = false; setOpen(next) }
  const enterTrigger = (event: PointerEvent) => {
    if (event.pointerType !== "mouse" || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return
    clearTimers()
    if (open) return
    openTimer.current = setTimeout(() => { skipRestoreFocus.current = false; openedByHover.current = true; setOpen(true) }, 120)
  }
  const leaveHover = () => {
    clearTimers()
    if (!openedByHover.current) return
    closeTimer.current = setTimeout(() => {
      if (content.current?.contains(document.activeElement)) return
      openedByHover.current = false
      skipRestoreFocus.current = true
      setOpen(false)
    }, 220)
  }
  const trigger=useDesktopNavigationTrigger()
  const { navigationMode } = useDesktopNavigation()
  const me = useMe(), pathname = usePathname(), t = useT(), unread = useUnreadCounts(pathname)
  const items = withBadges(withMyProfile(navItems,me.username),unread)
  if (navigationMode === "sidebar") return null
  return <div className="hidden lg:block desktop-navigation">
    <div className="flex items-center gap-0.5">
      <span aria-hidden className="h-4 w-px bg-foreground/10" />
      <Popover open={open} onOpenChange={changeOpen}>
      <PopoverTrigger ref={trigger} aria-label="Меню Lumyn" onPointerEnter={enterTrigger} onPointerLeave={leaveHover} onPointerDown={() => { clearTimers(); openedByHover.current = false }} onKeyDown={() => { clearTimers(); openedByHover.current = false }} className="group inline-flex size-10 items-center justify-center rounded-xl outline-none transition-colors hover:bg-foreground/5 focus-visible:ring-2 focus-visible:ring-ring aria-expanded:bg-foreground/7 aria-expanded:text-foreground" data-desktop-menu-trigger>
        <ChevronDown aria-hidden className={cn("size-3.5 text-muted-foreground transition-transform duration-200 motion-reduce:transition-none",open&&"rotate-180")} />
      </PopoverTrigger>
      <PopoverContent ref={content} align="start" sideOffset={14} onPointerEnter={clearTimers} onPointerLeave={leaveHover} onOpenAutoFocus={event => { if (openedByHover.current) event.preventDefault() }} onCloseAutoFocus={event => { if (skipRestoreFocus.current) { event.preventDefault(); skipRestoreFocus.current = false } }} className="lumyn-mega-menu max-h-(--radix-popover-content-available-height) w-[660px] max-w-[calc(100vw-32px)] gap-0 overflow-x-hidden overflow-y-auto overscroll-contain rounded-3xl border border-white/10 p-0 shadow-2xl" aria-label="Розділи Lumyn" onClick={event=>{if((event.target as Element).closest("a[href]"))changeOpen(false)}}>
        <nav aria-label={t("nav.mainAria")} className="grid grid-cols-2">
          <div className="border-r border-foreground/10">
            {[groups[0],groups[2]].map(group=><MenuGroup key={group.title} group={group} items={items} pathname={pathname} />)}
          </div>
          <div className="flex flex-col">
            <MenuGroup group={groups[1]} items={items} pathname={pathname} />
            <div className="mt-auto px-7 pt-2 pb-7"><Link href="/?compose=1" className="flex min-h-12 items-center gap-3 rounded-2xl border border-foreground/10 bg-foreground/5 px-4 font-semibold transition-colors hover:bg-foreground/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><DraftsNavIcon className="size-5" />{t("nav.newPost")}<ArrowUpRight className="ml-auto size-4 text-muted-foreground" /></Link></div>
          </div>
        </nav>
        <div className="desktop-only items-center justify-end border-t border-foreground/10 bg-foreground/[0.025] px-7 py-4 text-xs text-muted-foreground">Довідка · F1</div>
      </PopoverContent>
      </Popover>
    </div>
  </div>
}

function MenuGroup({group,items,pathname}:{group:typeof groups[number];items:ReturnType<typeof withBadges>;pathname:string}) {
  const t = useT()
  return <section className="px-7 py-6 [&+section]:border-t [&+section]:border-foreground/10">
    <h2 className="mb-3 text-xl font-semibold">{group.title}</h2>
    <ul className="space-y-0.5">{group.paths.map(path=>{
      const item = items.find(item=>path==="profile"?item.me:item.href===path)
      if(!item)return null
      const active = isActive(pathname,item.href)
      return <li key={path}><Link href={item.href} aria-current={active?"page":undefined} className={cn("group flex min-h-10 items-center gap-3 rounded-xl px-2.5 text-[13px] font-medium outline-none transition-colors hover:bg-foreground/7 focus-visible:ring-2 focus-visible:ring-ring",active?"bg-foreground/7 text-foreground":"text-foreground/75")}><item.icon className="size-[18px] shrink-0" /><span>{t(item.labelKey)}</span>{item.badge?<span className="ml-auto rounded-full bg-foreground/10 px-2 py-0.5 text-[11px] tabular-nums">{item.badge}</span>:null}</Link></li>
    })}</ul>
  </section>
}

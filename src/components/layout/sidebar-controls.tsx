"use client"

import { createContext, useContext, useEffect, useRef, useState } from "react"
import { Dialog as DialogPrimitive } from "radix-ui"
import { X } from "lucide-react"
import { Button } from "../ui/button"
import { cn } from "@/lib/utils"
import { parseSidebarPreference, SIDEBAR_COOKIE, SIDEBAR_STORAGE_KEY, NAVIGATION_COOKIE, type DesktopNavigationMode } from "@/lib/sidebar-preference"

const SidebarContext = createContext<{
  navigationMode: DesktopNavigationMode
  setNavigationMode: (mode: DesktopNavigationMode) => void
  desktopOpen: boolean
  mobileOpen: boolean
  ready: boolean
  desktopTriggerRef: React.RefObject<HTMLButtonElement | null>
  toggleDesktop: () => void
  setMobileOpen: (open: boolean) => void
} | null>(null)

function useSidebar() {
  const value = useContext(SidebarContext)
  if (!value) throw new Error("Sidebar controls require SidebarProvider")
  return value
}
export function useDesktopNavigationTrigger() { return useSidebar().desktopTriggerRef }
const noopNavigationMode: (mode: DesktopNavigationMode) => void = () => {}
export function useDesktopNavigation() {
  const value = useContext(SidebarContext)
  if (!value) return { navigationMode: "menu" as DesktopNavigationMode, setNavigationMode: noopNavigationMode }
  return { navigationMode: value.navigationMode, setNavigationMode: value.setNavigationMode }
}

function persistPreference(open: boolean) {
  try { window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(open)) } catch {}
  try { document.cookie = `${SIDEBAR_COOKIE}=${open}; Path=/; Max-Age=31536000; SameSite=Lax${window.location.protocol === "https:" ? "; Secure" : ""}` } catch {}
}

export function SidebarProvider({ children, initialOpen, initialNavigationMode = "menu" }: { children: React.ReactNode; initialOpen?: boolean; initialNavigationMode?: DesktopNavigationMode }) {
  const [navigationMode, updateNavigationMode] = useState(initialNavigationMode)
  function setNavigationMode(mode: DesktopNavigationMode) {
    updateNavigationMode(mode)
    document.cookie = `${NAVIGATION_COOKIE}=${mode}; Path=/; Max-Age=31536000; SameSite=Lax${window.location.protocol === "https:" ? "; Secure" : ""}`
  }
  const [initialPreference] = useState(initialOpen)
  const [desktopOpen, setDesktopOpen] = useState(initialPreference ?? false)
  const [ready, setReady] = useState(initialPreference !== undefined)
  const [animate, setAnimate] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const desktopTriggerRef = useRef<HTMLButtonElement>(null)
  const desktopOpenRef = useRef(desktopOpen)

  useEffect(() => {
    if (initialPreference !== undefined) return
    let cancelled = false
    queueMicrotask(() => {
      if (cancelled) return
      let next = true
      try { next = parseSidebarPreference(window.localStorage.getItem(SIDEBAR_STORAGE_KEY)) ?? true } catch {}
      desktopOpenRef.current = next
      setDesktopOpen(next)
      setReady(true)
      persistPreference(next)
    })
    return () => { cancelled = true }
  }, [initialPreference])

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1024px)")
    const onResize = () => { if (desktop.matches) setMobileOpen(false) }
    desktop.addEventListener("change", onResize)
    return () => { desktop.removeEventListener("change", onResize) }
  }, [])

  function toggleDesktop() {
    const next = !desktopOpenRef.current
    desktopOpenRef.current = next
    setAnimate(true)
    setDesktopOpen(next)
    persistPreference(next)
  }

  return (
    <SidebarContext.Provider value={{ navigationMode, setNavigationMode, desktopOpen, mobileOpen, ready, desktopTriggerRef, toggleDesktop, setMobileOpen }}>
      <DialogPrimitive.Root open={mobileOpen} onOpenChange={setMobileOpen}>
        <div className="group/sidebar" data-navigation={navigationMode} data-sidebar={desktopOpen ? "open" : "closed"} data-sidebar-animate={animate}>
          {children}
        </div>
      </DialogPrimitive.Root>
    </SidebarContext.Provider>
  )
}

function MenuToggleIcon({ open }: { open: boolean }) {
  const lineClass = "origin-center transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true" className="size-5">
    <path d="M5 12h14" className={lineClass} style={{ transform: open ? "rotate(45deg)" : "translateY(-5px)" }} />
    <path d="M5 12h14" className={lineClass} style={{ opacity: open ? 0 : 1, transform: open ? "scaleX(0.4)" : "scaleX(1)" }} />
    <path d="M5 12h14" className={lineClass} style={{ transform: open ? "rotate(-45deg)" : "translateY(5px)" }} />
  </svg>
}

export function SidebarToggle({ openLabel, closeLabel }: { openLabel: string; closeLabel: string }) {
  const { mobileOpen } = useSidebar()
  const buttonClass = "rounded-xl border transition-[background-color,border-color,transform] duration-200 active:scale-95 motion-reduce:transition-none motion-reduce:active:scale-100"
  return (
      <DialogPrimitive.Trigger asChild>
        <Button variant="ghost" size="icon" className={cn(buttonClass, "mobile-sidebar-trigger border-border/70 bg-card/60 hover:bg-muted lg:hidden")} aria-label={mobileOpen ? closeLabel : openLabel}>
          <MenuToggleIcon open={mobileOpen} />
        </Button>
      </DialogPrimitive.Trigger>
  )
}

export function DesktopSidebarToggle({ openLabel, closeLabel }: { openLabel: string; closeLabel: string }) {
  const { desktopOpen, ready, desktopTriggerRef, toggleDesktop } = useSidebar()
  const segmentClass = "transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
  return <Button
    variant="ghost"
    className="fixed top-1/2 z-40 hidden h-20 w-7 -translate-y-1/2 rounded-none border-0 bg-transparent p-0 text-muted-foreground shadow-none transition-[left,color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-transparent hover:text-foreground aria-expanded:bg-transparent aria-expanded:text-muted-foreground aria-expanded:hover:text-foreground active:scale-100 lg:inline-flex group-data-[sidebar-animate=false]/sidebar:transition-none motion-reduce:transition-none"
    style={{ left: desktopOpen ? "calc(14rem - 14px)" : "0px" }}
    disabled={!ready} aria-busy={!ready || undefined}
    ref={desktopTriggerRef} onClick={toggleDesktop} aria-controls="lumyn-sidebar" aria-expanded={desktopOpen}
    aria-label={desktopOpen ? closeLabel : openLabel} title={desktopOpen ? closeLabel : openLabel}
  >
    <svg viewBox="0 0 16 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" className="size-8 w-4">
      <path d="M8 12V5" className={segmentClass} style={{ transformOrigin: "8px 12px", transform: desktopOpen ? "rotate(0deg)" : "rotate(-28deg)" }} />
      <path d="M8 12V19" className={segmentClass} style={{ transformOrigin: "8px 12px", transform: desktopOpen ? "rotate(0deg)" : "rotate(28deg)" }} />
    </svg>
  </Button>
}

export function SidebarPanel({ children, title, closeLabel }: {
  children: React.ReactNode
  title: string
  closeLabel: string
}) {
  const { navigationMode, desktopTriggerRef, setMobileOpen } = useSidebar()
  return (
    <>
      <aside
        id="lumyn-sidebar" aria-label={title} aria-hidden={navigationMode !== "sidebar" || undefined} inert={navigationMode !== "sidebar"}
        className={cn("fixed top-14 bottom-0 left-0 z-30 hidden w-56 flex-col gap-1 overflow-y-auto overscroll-contain bg-background px-4 pt-5 pb-4", navigationMode === "sidebar" && "lg:flex")}
      >
        {children}
      </aside>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="lumyn-mobile-overlay fixed inset-0 z-50 bg-black/50 duration-200 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 motion-reduce:animate-none lg:hidden" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          onCloseAutoFocus={(event) => {
            if (window.matchMedia("(min-width: 1024px)").matches) {
              event.preventDefault()
              desktopTriggerRef.current?.focus()
            }
          }}
          className="lumyn-mobile-sheet fixed inset-y-0 left-0 z-50 flex w-72 max-w-[calc(100%-3rem)] flex-col rounded-r-3xl border-r outline-none duration-200 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-left data-[state=closed]:animate-out data-[state=closed]:slide-out-to-left motion-reduce:animate-none lg:hidden"
          onClick={(event) => {
            if ((event.target as Element).closest("a[href]")) setMobileOpen(false)
          }}
        >
          <div className="flex h-14 shrink-0 items-center justify-between border-b px-4">
            <DialogPrimitive.Title className="text-sm font-semibold">{title}</DialogPrimitive.Title>
            <DialogPrimitive.Close asChild>
              <Button variant="ghost" size="icon-sm" aria-label={closeLabel}><X /></Button>
            </DialogPrimitive.Close>
          </div>
          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            {children}
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </>
  )
}

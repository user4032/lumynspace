"use client"

import { createContext, useContext, useEffect, useRef, useState } from "react"
import { Dialog as DialogPrimitive } from "radix-ui"
import { Menu, PanelLeftClose, PanelLeftOpen, X } from "lucide-react"
import { Button } from "../ui/button"

const PREFERENCE = "lumyn:sidebar-open"
const SidebarContext = createContext<{
  desktopOpen: boolean
  desktopTriggerRef: React.RefObject<HTMLButtonElement | null>
  toggleDesktop: () => void
  setMobileOpen: (open: boolean) => void
} | null>(null)

function useSidebar() {
  const value = useContext(SidebarContext)
  if (!value) throw new Error("Sidebar controls require SidebarProvider")
  return value
}

export function SidebarProvider({ children }: { children: React.ReactNode }) {
  const [desktopOpen, setDesktopOpen] = useState(true)
  const [mobileOpen, setMobileOpen] = useState(false)
  const desktopTriggerRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    let cancelled = false
    queueMicrotask(() => {
      if (cancelled) return
      try { setDesktopOpen(window.localStorage.getItem(PREFERENCE) !== "false") } catch { /* Optional preference. */ }
    })
    // A modal opened on a phone must not leave the desktop page scroll-locked.
    const desktop = window.matchMedia("(min-width: 768px)")
    const onResize = () => { if (desktop.matches) setMobileOpen(false) }
    desktop.addEventListener("change", onResize)
    return () => { cancelled = true; desktop.removeEventListener("change", onResize) }
  }, [])

  function toggleDesktop() {
    const next = !desktopOpen
    setDesktopOpen(next)
    try { window.localStorage.setItem(PREFERENCE, String(next)) } catch { /* Still works without storage. */ }
  }

  return (
    <SidebarContext.Provider value={{ desktopOpen, desktopTriggerRef, toggleDesktop, setMobileOpen }}>
      <DialogPrimitive.Root open={mobileOpen} onOpenChange={setMobileOpen}>
        <div className="group/sidebar" data-sidebar={desktopOpen ? "open" : "closed"}>
          {children}
        </div>
      </DialogPrimitive.Root>
    </SidebarContext.Provider>
  )
}

export function SidebarToggle({ openLabel, closeLabel }: { openLabel: string; closeLabel: string }) {
  const { desktopOpen, desktopTriggerRef, toggleDesktop } = useSidebar()
  return (
    <>
      <Button
        variant="ghost" size="icon-sm" className="hidden md:inline-flex"
        ref={desktopTriggerRef} onClick={toggleDesktop} aria-controls="lumyn-sidebar" aria-expanded={desktopOpen}
        aria-label={desktopOpen ? closeLabel : openLabel} title={desktopOpen ? closeLabel : openLabel}
      >
        {desktopOpen ? <PanelLeftClose /> : <PanelLeftOpen />}
      </Button>
      <DialogPrimitive.Trigger asChild>
        <Button variant="ghost" size="icon-sm" className="md:hidden" aria-label={openLabel}>
          <Menu />
        </Button>
      </DialogPrimitive.Trigger>
    </>
  )
}

export function SidebarPanel({ children, title, closeLabel }: {
  children: React.ReactNode
  title: string
  closeLabel: string
}) {
  const { desktopOpen, desktopTriggerRef, setMobileOpen } = useSidebar()
  return (
    <>
      <aside
        id="lumyn-sidebar" aria-label={title} aria-hidden={!desktopOpen || undefined} inert={!desktopOpen}
        className="fixed top-14 bottom-0 left-0 z-30 hidden w-56 flex-col overflow-y-auto border-r bg-background px-3 py-4 transition-transform duration-200 md:flex data-[closed=true]:-translate-x-full motion-reduce:transition-none"
        data-closed={!desktopOpen}
      >
        {children}
      </aside>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/50 duration-200 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 motion-reduce:animate-none md:hidden" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          onCloseAutoFocus={(event) => {
            if (window.matchMedia("(min-width: 768px)").matches) {
              event.preventDefault()
              desktopTriggerRef.current?.focus()
            }
          }}
          className="fixed inset-y-0 left-0 z-50 flex w-72 max-w-[calc(100%-3rem)] flex-col border-r bg-background shadow-xl outline-none duration-200 data-[state=open]:animate-in data-[state=open]:slide-in-from-left data-[state=closed]:animate-out data-[state=closed]:slide-out-to-left motion-reduce:animate-none md:hidden"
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

import { Header } from "@/components/layout/header"
import { Sidebar } from "@/components/layout/sidebar"
import { RightRail } from "@/components/layout/right-rail"
import { MobileNav } from "@/components/layout/mobile-nav"
import { CommandMenuProvider } from "@/components/layout/command-menu"
import { ViewerSync } from "@/components/viewer-sync"
import { PushSetup } from "@/components/push-setup"
import { Suspense } from "react"
import { getSupabaseServerClient } from "@/lib/supabase/server"
import { isMockMode } from "@/lib/env"
import { SidebarProvider } from "@/components/layout/sidebar-controls"
import { CalmLayout } from "@/components/calm-controls"

export default function MainLayout({ children }: LayoutProps<"/">) {
  return (
    <CommandMenuProvider>
      <SidebarProvider>
        <Suspense fallback={<div className="min-h-dvh" aria-busy="true" />}>
          <SessionShell>{children}</SessionShell>
        </Suspense>
      </SidebarProvider>
    </CommandMenuProvider>
  )
}

async function SessionShell({ children }: { children: React.ReactNode }) {
  const client = await getSupabaseServerClient()
  const claims = client ? await client.auth.getClaims() : null
  const guest = !isMockMode && !claims?.data?.claims?.sub
  return (
    <CalmLayout>
      {!guest && <><ViewerSync /><PushSetup /></>}
      <Header guest={guest} />
      {!guest && <Sidebar />}
      <div className={!guest ? "transition-[padding-left] duration-200 md:pl-56 group-data-[sidebar=closed]/sidebar:md:pl-0 motion-reduce:transition-none" : undefined}>
        <div className="group/shell mx-auto flex max-w-[1240px] justify-center px-0 md:px-4">
          <main
            id="content"
            className="min-h-[calc(100dvh-3.5rem)] min-w-0 flex-1 pb-16 md:pb-0 lg:max-w-[680px] group-has-[[data-layout=wide]]/shell:lg:max-w-none"
          >
            {children}
          </main>
          {!guest && <RightRail />}
        </div>
      </div>
      {!guest && <MobileNav />}
    </CalmLayout>
  )
}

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
import { ContentShell } from "@/components/layout/content-shell"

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
        <ContentShell rail={!guest && <RightRail />}>{children}</ContentShell>
      </div>
      {!guest && <MobileNav />}
    </CalmLayout>
  )
}

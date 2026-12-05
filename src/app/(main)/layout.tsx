import { Header } from "@/components/layout/header"
import { Sidebar } from "@/components/layout/sidebar"
import { RightRail } from "@/components/layout/right-rail"
import { MobileNav } from "@/components/layout/mobile-nav"
import { CommandMenuProvider } from "@/components/layout/command-menu"
import { ViewerSync } from "@/components/viewer-sync"
import { ViewerPresence } from "@/components/viewer-presence"
import { PushSetup } from "@/components/push-setup"
import { Suspense } from "react"
import { getSupabaseServerClient } from "@/lib/supabase/server"
import { isMockMode } from "@/lib/env"
import { SidebarProvider } from "@/components/layout/sidebar-controls"
import { CalmLayout } from "@/components/calm-controls"
import { ContentShell } from "@/components/layout/content-shell"
import { cookies } from "next/headers"
import { parseSidebarPreference, SIDEBAR_COOKIE, parseNavigationMode, NAVIGATION_COOKIE } from "@/lib/sidebar-preference"
import { ChatOutboxProvider } from "@/components/chat/chat-outbox-provider"
import { currentUser } from "@/lib/mock-data"
import { LiveNotificationToasts } from "@/components/layout/live-notification-toasts"

export default function MainLayout({ children }: LayoutProps<"/">) {
  return (
    <CommandMenuProvider>
      <Suspense fallback={<div className="min-h-dvh" aria-busy="true" />}>
        <SessionShell>{children}</SessionShell>
      </Suspense>
    </CommandMenuProvider>
  )
}

async function SessionShell({ children }: { children: React.ReactNode }) {
  const preferences = await cookies()
  const initialOpen = parseSidebarPreference(preferences.get(SIDEBAR_COOKIE)?.value)
  const initialNavigationMode = parseNavigationMode(preferences.get(NAVIGATION_COOKIE)?.value)
  const client = await getSupabaseServerClient()
  const claims = client ? await client.auth.getClaims() : null
  const guest = !isMockMode && !claims?.data?.claims?.sub
  return (
    <SidebarProvider initialOpen={initialOpen} initialNavigationMode={initialNavigationMode}>
      <CalmLayout>
        {!guest && <><ViewerSync /><PushSetup /><ViewerPresence ownerId={isMockMode ? currentUser.id : String(claims?.data?.claims?.sub || "")} /></>}
        <Header guest={guest} />
        {!guest && <LiveNotificationToasts />}
        {!guest && <Sidebar />}
        <ContentShell guest={guest} rail={!guest && <RightRail />}>{guest ? children : <ChatOutboxProvider key={isMockMode ? currentUser.id : claims?.data?.claims?.sub} ownerId={isMockMode ? currentUser.id : String(claims?.data?.claims?.sub || "")}>{children}</ChatOutboxProvider>}</ContentShell>
        {!guest && <MobileNav />}
      </CalmLayout>
    </SidebarProvider>
  )
}

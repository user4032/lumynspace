import type { Metadata, Viewport } from "next"
import { Suspense } from "react"
import { GeistSans } from "geist/font/sans"
import { GeistMono } from "geist/font/mono"
import { Providers } from "@/components/providers"
import { ConfirmDialogProvider } from "@/components/ui/confirm-dialog"
import { I18nProvider } from "@/lib/i18n/context"
import { getLocale } from "@/lib/i18n/server"
import "./globals.css"
import "./mobile-navigation.css"
import "./chat-workspace.css"
import "./glass-refinement.css"
import "./welcome.css"
import "./public-glass-button.css"
import "./welcome-showcase.css"
import "./music-now.css"
import "./navigation-interactions.css"
import "./liquid-glass-buttons.css"
import "./settings-layout.css"
import "./public-refinement.css"
import "./about.css"
import { MediaCacheSetup } from "@/components/media-cache-setup"
import { LoginHistorySetup } from "@/components/auth/login-history-setup"
import { AudioMiniPlayer } from "@/components/audio-mini-player"
import { DesktopShell } from "@/components/desktop-shell"

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "https://lumyn.space"
const DESCRIPTION = "Світло замість лайків, стрічка з кермом, жодних темних патернів. За запрошеннями, з 16 років."
export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: {
    default: "Lumyn — соцмережа, яка не кричить",
    template: "%s · Lumyn",
  },
  description: DESCRIPTION,
  openGraph: {
    type: "website",
    siteName: "Lumyn",
    locale: "uk_UA",
    images: ["/api/og"],
  },
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#000000" },
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
  ],
}

async function LocalizedContent({ children }: { children: React.ReactNode }) {
  const locale = await getLocale()
  return (
    <I18nProvider key={locale} locale={locale}>
      <MediaCacheSetup />
      <LoginHistorySetup />
      <DesktopShell />
      {children}
      <Suspense fallback={null}><AudioMiniPlayer floating /></Suspense>
      <ConfirmDialogProvider />
    </I18nProvider>
  )
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="uk"
      className={`${GeistSans.variable} ${GeistMono.variable} antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-dvh">
        <Providers>
          <Suspense fallback={<div className="min-h-dvh" aria-busy="true" />}>
            <LocalizedContent>{children}</LocalizedContent>
          </Suspense>
        </Providers>
      </body>
    </html>
  )
}

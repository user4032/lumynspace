"use client"

import { ThemeProvider } from "next-themes"
import { MotionConfig } from "framer-motion"
import { TooltipProvider } from "@/components/ui/tooltip"
import { Toaster } from "@/components/ui/sonner"
import { Suspense } from "react"
import { NavigationHistory } from "@/components/layout/navigation-history"
import { LiquidGlassFilters } from "@/components/liquid-glass-filters"
import { AudioPlaybackProvider } from "@/components/audio-playback"
import { PwaTouchGestures } from "@/components/pwa-touch-gestures"

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="dark" enableSystem disableTransitionOnChange>
      <MotionConfig reducedMotion="user">
        <TooltipProvider>
          <LiquidGlassFilters />
          <PwaTouchGestures />
          <Suspense fallback={null}><NavigationHistory /></Suspense>
          <AudioPlaybackProvider>{children}</AudioPlaybackProvider>
          <Toaster position="bottom-right" />
        </TooltipProvider>
      </MotionConfig>
    </ThemeProvider>
  )
}

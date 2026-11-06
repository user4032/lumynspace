import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"
import { LoginCard } from "@/components/auth/login-card"
import { LanguageSwitcher } from "@/components/language-switcher"
import { Logo } from "@/components/logo"
import { ThemeSwitcher } from "@/components/theme-toggle"
import { getT } from "@/lib/i18n/server"
import { PublicAccountProvider } from "@/components/public-account"

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT()
  return { title: t("login.title") }
}

export default function LoginPage() {
  return (
    <div className="relative isolate min-h-dvh bg-background text-foreground">
      <header className="absolute inset-x-0 top-0 z-20 flex items-center justify-between px-5 py-4 sm:px-8 sm:py-5">
        <Link
          href="/"
          aria-label="Lumyn"
          className="rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
        >
          <Logo className="md:max-xl:[&>span]:hidden" />
        </Link>
        <div className="flex items-center gap-0.5">
          <LanguageSwitcher />
          <ThemeSwitcher />
        </div>
      </header>

      <main className="relative z-10 flex min-h-dvh items-center justify-center px-5 py-24">
        <Suspense fallback={<div className="h-[420px] w-full max-w-[360px]" aria-busy="true" />}>
          <PublicAccountProvider><LoginCard /></PublicAccountProvider>
        </Suspense>
      </main>
    </div>
  )
}

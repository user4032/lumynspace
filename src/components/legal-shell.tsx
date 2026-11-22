"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Logo } from "@/components/logo"
import { ThemeSwitcher, useMounted } from "@/components/theme-toggle"
import { PublicAccountProvider, PublicAccountMenu, ReturnToApp, usePublicAccount } from "@/components/public-account"
import { cn } from "@/lib/utils"
import { useScrolledHeader } from "@/hooks/use-scrolled-header"

const PAGES = [
  { href: "/about", label: "Про нас" },
  { href: "/guidelines", label: "Правила" },
  { href: "/terms", label: "Умови" },
  { href: "/privacy", label: "Приватність" },
  { href: "/contact", label: "Контакти" },
]

const FOOTER = [
  {
    title: "Продукт",
    links: [
      { href: "/welcome", label: "Почати" },
      { href: "/download", label: "Завантажити додаток" },
      { href: "/about", label: "Про нас" },
      { href: "/login", label: "Увійти" },
    ],
  },
  {
    title: "Норми",
    links: [
      { href: "/guidelines", label: "Правила спільноти" },
      { href: "/terms", label: "Умови використання" },
      { href: "/privacy", label: "Конфіденційність" },
    ],
  },
  {
    title: "Зв'язок",
    links: [
      { href: "/contact", label: "Контакти" },
      { href: "/contact#support", label: "Підтримка" },
      { href: "mailto:privacy@lumyn.space", label: "Приватність" },
    ],
  },
]

export function LegalShell({ children }: { children: React.ReactNode }) {
  return <PublicAccountProvider><LegalShellContent>{children}</LegalShellContent></PublicAccountProvider>
}

export function LegalShellContent({ children }: { children: React.ReactNode }) {
  const header = useScrolledHeader()
  const pathname = usePathname()
  const mounted = useMounted()
  const account = usePublicAccount()

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <header ref={header} className="welcome-header sticky top-0 z-20">
        <div className="flex min-h-14 flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2 sm:px-6 lg:grid lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
          <div className="flex shrink-0 items-center gap-2">
          <Link href="/" aria-label="Lumyn — на головну" className="inline-flex shrink-0 items-center">
            <Logo />
          </Link>
          <ReturnToApp />
          </div>
          <nav aria-label="Інформаційні сторінки" className="order-last w-full overflow-x-auto lg:order-none lg:w-auto lg:justify-self-center">
            <div className="mx-auto flex w-max items-center gap-1">
            {PAGES.map((p) => {
              const active = pathname === p.href
              return (
                <Link
                  key={p.href}
                  href={p.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "shrink-0 rounded-full px-3 py-1.5 text-[13px] font-medium whitespace-nowrap transition-colors",
                    active ? "bg-muted text-foreground" : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                  )}
                >
                  {p.label}
                </Link>
              )
            })}
            </div>
          </nav>
          <div className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-2"><ThemeSwitcher /><PublicAccountMenu /></div>
        </div>
      </header>

      <main className="flex-1">
        {children}
      </main>

      <footer className="border-t border-border/60">
        <div className="mx-auto grid max-w-5xl gap-8 px-5 py-12 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <Logo />
            <p className="mt-3 max-w-56 text-[13px] leading-relaxed text-muted-foreground">
              Спокійна соцмережа, зроблена в Україні. Світло замість лайків, ви замість алгоритму.
            </p>
          </div>
          {FOOTER.map((col) => (
            <nav key={col.title} aria-label={col.title}>
              <p className="text-[13px] font-semibold">{col.title}</p>
              <ul className="mt-3 space-y-2">
                {col.links.filter(link => link.href !== "/login" || account.status === "guest").map((l) => (
                  <li key={l.label}>
                    <Link href={l.href} className="text-[13px] text-muted-foreground transition-colors hover:text-foreground">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <div className="border-t border-border/60">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-5 py-4 text-xs text-muted-foreground">
            <span>© {mounted ? new Date().getFullYear() : 2026} Lumyn. Усі права захищено.</span>
            <span>OZHKHVSKI</span>
          </div>
        </div>
      </footer>
    </div>
  )
}

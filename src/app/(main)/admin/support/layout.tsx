import type { Metadata } from "next"
import { Suspense } from "react"
import { requireAdmin } from "@/lib/admin"
import { AdminNav } from "@/components/admin/admin-nav"

export const metadata: Metadata = { title: "Адмін · Підтримка", robots: { index: false, follow: false } }

export default function SupportLayout({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6"><Suspense fallback={<p className="text-sm text-muted-foreground">Завантаження підтримки…</p>}><AdminAccess>{children}</AdminAccess></Suspense></div>
}
async function AdminAccess({ children }: { children: React.ReactNode }) {
  await requireAdmin()
  return <><AdminNav active="support" />{children}</>
}

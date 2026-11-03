import type { Metadata } from "next"
import { Suspense } from "react"
import { requireAdmin } from "@/lib/admin"
import { AdminNav } from "@/components/admin/admin-nav"

export const metadata: Metadata = { title: "Адмін · Оновлення", robots: { index: false, follow: false } }

export default function UpdatesAdminLayout({ children }: { children: React.ReactNode }) {
  return <div className="px-4 py-8 sm:px-6"><Suspense fallback={<p className="text-sm text-muted-foreground">Завантаження…</p>}><AdminAccess>{children}</AdminAccess></Suspense></div>
}

async function AdminAccess({ children }: { children: React.ReactNode }) {
  await requireAdmin()
  return <><AdminNav active="updates" />{children}</>
}

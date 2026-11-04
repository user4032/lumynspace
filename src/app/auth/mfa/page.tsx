import type { Metadata } from "next"
import { Suspense } from "react"
import { MfaChallenge } from "@/components/auth/mfa-challenge"

export const metadata: Metadata = { title: "Підтвердження входу", robots: { index: false, follow: false } }

export default function MfaPage() {
  return <main className="flex min-h-dvh items-center justify-center p-5"><Suspense fallback={<p>Завантаження…</p>}><MfaChallenge /></Suspense></main>
}

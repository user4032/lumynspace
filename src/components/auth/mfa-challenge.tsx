"use client"

import { useEffect, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Loader2, ShieldCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { getSupabaseBrowserClient } from "@/lib/supabase/client"
import { assuranceDecision, safeReturnPath } from "@/lib/auth-assurance"
import { signOut } from "@/lib/actions/auth"

export function MfaChallenge() {
  const router = useRouter()
  const params = useSearchParams()
  const next = safeReturnPath(params.get("next"))
  const [challenge, setChallenge] = useState<{ factorId: string; challengeId: string } | null>(null)
  const [code, setCode] = useState("")
  const [error, setError] = useState("")
  const [pending, setPending] = useState(true)
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        const client = getSupabaseBrowserClient()
        if (!client) throw new Error("Вхід недоступний")
        const { data: claims } = await client.auth.getClaims()
        if (!claims?.claims?.sub) { router.replace("/login"); return }
        const assurance = await client.auth.mfa.getAuthenticatorAssuranceLevel()
        const decision = assuranceDecision(assurance.data, assurance.error)
        if (decision === "error") throw new Error("Не вдалося перевірити другий фактор")
        if (decision === "allowed") { router.replace(next); router.refresh(); return }
        const factors = await client.auth.mfa.listFactors()
        if (factors.error) throw new Error("Не вдалося завантажити фактори входу")
        const factor = factors.data.totp.find((item) => item.status === "verified")
        if (!factor) throw new Error("Не знайдено підтверджений автентифікатор")
        const result = await client.auth.mfa.challenge({ factorId: factor.id })
        if (result.error || !result.data) throw new Error("Не вдалося почати перевірку. Спробуйте ще раз")
        if (!cancelled) setChallenge({ factorId: factor.id, challengeId: result.data.id })
      } catch (err) { if (!cancelled) setError(err instanceof Error ? err.message : "Перевірка входу недоступна") }
      finally { if (!cancelled) setPending(false) }
    })()
    return () => { cancelled = true }
  }, [router, next, retry])
  async function verify(event: React.FormEvent) {
    event.preventDefault()
    if (!challenge) return
    setPending(true); setError("")
    try {
      const client = getSupabaseBrowserClient()
      if (!client) throw new Error("Вхід недоступний")
      const result = await client.auth.mfa.verify({ ...challenge, code })
      if (result.error) throw new Error("Код не підійшов або перевірка протермінована. Спробуйте ще раз")
      router.replace(next); router.refresh()
    } catch (err) { setError(err instanceof Error ? err.message : "Не вдалося підтвердити вхід") }
    finally { setPending(false) }
  }
  return <section className="w-full max-w-sm space-y-5 rounded-2xl border p-6">
    <ShieldCheck className="size-8 text-brand" /><h1 className="text-2xl font-semibold">Підтвердіть вхід</h1><p className="text-sm leading-6 text-muted-foreground">Введіть код із застосунку-автентифікатора. Доступ до акаунта відкриється після перевірки.</p>
    <form onSubmit={verify} className="space-y-3"><label htmlFor="mfa-code" className="text-sm">Код підтвердження</label><Input id="mfa-code" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" placeholder="000000" className="text-center font-mono text-xl tracking-[0.4em]" disabled={pending || !challenge} />{error && <p role="alert" className="text-sm text-destructive">{error}</p>}<Button className="w-full" variant="brand" disabled={pending || !challenge || code.length !== 6}>{pending && <Loader2 className="animate-spin" />} Підтвердити</Button></form>
    <div className="flex justify-between gap-2"><Button type="button" size="sm" variant="ghost" disabled={pending} onClick={() => { setPending(true); setError(""); setChallenge(null); setRetry((r) => r + 1) }}>Почати знову</Button><Button type="button" size="sm" variant="ghost" onClick={() => void signOut()}>Вийти</Button></div>
  </section>
}

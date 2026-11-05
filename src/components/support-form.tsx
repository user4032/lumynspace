"use client"

import { useRef, useState } from "react"
import Link from "next/link"
import { CheckCircle2, LifeBuoy, Loader2, Send } from "lucide-react"
import { usePublicAccount } from "./public-account"
import { Button } from "./ui/button"
import { Input } from "./ui/input"

export function SupportForm() {
  const account = usePublicAccount()
  const [email, setEmail] = useState<string | null>(null), [name, setName] = useState("")
  const [subject, setSubject] = useState(""), [message, setMessage] = useState(""), [company, setCompany] = useState("")
  const [pending, setPending] = useState(false), [error, setError] = useState(""), [reference, setReference] = useState("")
  const attempt = useRef<{ fingerprint: string; id: string } | null>(null)
  const busy = useRef(false)
  if (reference) return <section id="support" className="mt-10 scroll-mt-28 rounded-3xl border bg-card p-6 sm:p-8" aria-live="polite"><CheckCircle2 className="size-9 text-brand" /><h2 className="mt-4 text-xl font-semibold">Звернення надіслано</h2><p className="mt-2 text-sm leading-relaxed text-muted-foreground">Номер звернення: <strong>{reference}</strong>. Відповідь прийде на {email ?? account.email}.</p><Button type="button" variant="outline" className="mt-5" onClick={() => { setReference(""); setSubject(""); setMessage(""); attempt.current = null }}>Написати ще</Button></section>
  return <section id="support" className="mt-10 scroll-mt-28 rounded-3xl border bg-card p-6 shadow-sm sm:p-8">
    <div className="flex items-center gap-3"><span className="grid size-11 place-items-center rounded-2xl bg-brand/10 text-brand"><LifeBuoy className="size-6" /></span><div><h2 className="text-xl font-semibold">Написати в підтримку</h2><p className="mt-1 text-sm text-muted-foreground">Опишіть питання — відповімо вам на email.</p></div></div>
    <form className="mt-7 space-y-5" onSubmit={async event => {
      event.preventDefault()
      if (busy.current) return
      const payload = { email: email ?? account.email, name, subject, message, company }
      const fingerprint = JSON.stringify(payload)
      if (attempt.current?.fingerprint !== fingerprint) attempt.current = { fingerprint, id: crypto.randomUUID() }
      busy.current = true; setPending(true); setError("")
      try {
        const response = await fetch("/api/support", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...payload, requestId: attempt.current.id }) })
        const result = await response.json().catch(() => null)
        if (!response.ok || !result?.ok || !result?.reference) throw new Error(result?.error || "Не вдалося надіслати звернення. Спробуйте ще раз.")
        setReference(result.reference)
      } catch (failure) { setError(failure instanceof TypeError ? "Не вдалося з’єднатися із сервером. Ваш текст збережений у формі." : failure instanceof Error ? failure.message : "Не вдалося надіслати звернення.") }
      finally { busy.current = false; setPending(false) }
    }}>
      <fieldset disabled={pending} className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2"><label className="space-y-2 text-sm font-medium"><span>Ваш email *</span><Input type="email" autoComplete="email" value={email ?? account.email} onChange={event => setEmail(event.target.value)} maxLength={254} required placeholder="you@example.com" /></label><label className="space-y-2 text-sm font-medium"><span>Ім’я · необов’язково</span><Input autoComplete="name" value={name} onChange={event => setName(event.target.value)} maxLength={80} /></label></div>
        <label className="block space-y-2 text-sm font-medium"><span>Тема *</span><Input value={subject} onChange={event => setSubject(event.target.value)} minLength={3} maxLength={120} required placeholder="Наприклад, не завантажується відео" /></label>
        <label className="block space-y-2 text-sm font-medium"><span>Повідомлення *</span><textarea value={message} onChange={event => setMessage(event.target.value)} minLength={10} maxLength={5000} required rows={7} className="w-full resize-y rounded-xl border bg-background px-3 py-2.5 text-sm leading-relaxed outline-none focus-visible:ring-2 focus-visible:ring-ring" placeholder="Що сталося, де саме й які дії до цього призвели?" /><span className="block text-right text-xs font-normal text-muted-foreground">{message.length}/5000</span></label>
        <div hidden aria-hidden="true"><label>Company<input value={company} onChange={event => setCompany(event.target.value)} tabIndex={-1} autoComplete="off" /></label></div>
        <p className="text-xs leading-relaxed text-muted-foreground">Email і текст звернення надійдуть команді підтримки для відповіді. Не додавайте паролі чи коди входу. <Link href="/privacy" className="underline underline-offset-2">Приватність</Link></p>
        {error && <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
        <Button type="submit" size="lg" className="rounded-full">{pending ? <Loader2 className="animate-spin" /> : <Send className="size-4" />}{pending ? "Надсилаємо…" : "Надіслати звернення"}</Button>
      </fieldset>
    </form>
  </section>
}

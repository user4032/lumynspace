import type { Metadata } from "next"
import Link from "next/link"
import { ArrowUpRight, Check, Monitor } from "lucide-react"
import { Logo } from "@/components/logo"

export const metadata: Metadata = {title:"Поверніться до Lumyn",robots:{index:false,follow:false}}

export default function DesktopCompletePage() {
  return <main className="relative grid min-h-dvh place-items-center overflow-hidden bg-background px-5 py-16">
    <div aria-hidden className="pointer-events-none absolute top-1/4 left-1/2 size-96 -translate-x-1/2 rounded-full bg-brand/8 blur-[100px]"/>
    <section className="relative w-full max-w-md rounded-[32px] border border-foreground/10 bg-card/70 p-8 shadow-2xl shadow-black/10 backdrop-blur-2xl sm:p-10">
      <Logo/><div className="mt-10 inline-flex size-14 items-center justify-center rounded-2xl border border-foreground/10 bg-foreground/5"><Monitor className="size-6"/></div>
      <p className="mt-6 flex items-center gap-2 text-xs font-medium text-muted-foreground"><Check className="size-3.5"/>Запит передано застосунку</p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight">Поверніться до Lumyn</h1>
      <p className="mt-4 text-sm leading-7 text-muted-foreground">Завершіть вхід у вікні додатка. Якщо для акаунта ввімкнено двофакторний захист, підтвердьте його там.</p>
      <div className="mt-8 rounded-2xl bg-foreground/5 px-4 py-3 text-xs leading-6 text-muted-foreground">Цю вкладку можна закрити. Паролі й токени входу в її адресі не передаються.</div>
      <Link href="/contact#support" className="mt-6 inline-flex items-center gap-2 text-xs font-medium text-muted-foreground hover:text-foreground">Потрібна допомога?<ArrowUpRight className="size-3.5"/></Link>
    </section>
  </main>
}

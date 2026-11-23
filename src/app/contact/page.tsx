import type { Metadata } from "next"
import Image from "next/image"
import Link from "next/link"
import { Suspense } from "react"
import { AlertTriangle, Inbox, Lock, Mail, Megaphone } from "lucide-react"
import { pageMeta } from "@/lib/seo"
import { LegalShell } from "@/components/legal-shell"
import { SupportForm } from "@/components/support-form"
import { Button } from "@/components/ui/button"
import { getSupabaseServerClient } from "@/lib/supabase/server"
import { getT } from "@/lib/i18n/server"

export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getT()
  return pageMeta(t("contact.metaTitle"), t("contact.metaDesc"), "/contact", locale)
}

export default async function ContactPage() {
  const { t } = await getT()
  const channels = [
    { icon: Lock, title: t("contact.channel.privacyTitle"), desc: t("contact.channel.privacyDesc"), mail: "privacy@lumyn.space" },
    { icon: AlertTriangle, title: t("contact.channel.securityTitle"), desc: t("contact.channel.securityDesc"), mail: "security@lumyn.space" },
    { icon: Megaphone, title: t("contact.channel.pressTitle"), desc: t("contact.channel.pressDesc"), mail: "hello@lumyn.space" },
  ]
  return <LegalShell>
    <div className="mx-auto max-w-5xl px-5 py-12 sm:py-16">
      <header className="max-w-2xl"><p className="text-sm font-medium text-brand">{t("contact.eyebrow")}</p><h1 className="mt-3 text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">{t("contact.title")}</h1><p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">{t("contact.desc")}</p></header>
      <Button asChild variant="outline" className="mt-6 rounded-full"><Link href="/support">{t("pub.myTickets")}</Link></Button>
      <Suspense fallback={null}><SupportAdminLink /></Suspense>
      <SupportForm />
      <div className="mt-8 flex flex-wrap items-center gap-3 rounded-2xl border bg-background p-5">
        <Image src="/telegram-logo.jpg" width={44} height={44} alt="" className="size-11 shrink-0 rounded-xl" />
        <div className="min-w-0 flex-1"><p className="text-sm font-semibold">{t("contact.telegramTitle")}</p><p className="text-sm text-muted-foreground">{t("contact.telegramDesc")}</p></div>
        <a href="https://t.me/d4nys" target="_blank" rel="noopener noreferrer" className="rounded-full border px-4 py-2 text-sm font-medium transition-colors hover:bg-muted">@d4nys</a>
      </div>
      <div className="mt-10 grid gap-4 sm:grid-cols-3">{channels.map(channel => <a key={channel.mail} href={"mailto:" + channel.mail} className="group rounded-2xl border bg-subtle/40 p-5 transition-colors hover:bg-subtle/70"><div className="flex items-center justify-between"><channel.icon className="size-5 text-brand" /><Mail className="size-4 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" /></div><h2 className="mt-4 text-sm font-semibold">{channel.title}</h2><p className="mt-1 text-sm leading-relaxed text-muted-foreground">{channel.desc}</p><p className="mt-3 break-all text-xs text-foreground">{channel.mail}</p></a>)}</div>
    </div>
  </LegalShell>
}

async function SupportAdminLink() {
  const { t } = await getT()
  const supabase = await getSupabaseServerClient({ allowPendingMfa: true })
  if (!supabase) return null
  const { data } = await supabase.auth.getClaims()
  if (!data?.claims?.sub) return null
  const { data: admin } = await supabase.rpc("is_admin")
  return admin === true ? <Button asChild variant="outline" className="mt-6 rounded-full"><Link href="/admin/support"><Inbox /> {t("contact.admin")}</Link></Button> : null
}

import type { Metadata } from "next"
import Link from "next/link"
import { Compass, Eye, HeartHandshake, ShieldCheck } from "lucide-react"
import { pageMeta } from "@/lib/seo"
import { LegalShell } from "@/components/legal-shell"
import { TryLumynButton } from "@/components/public-account"
import { SparkIcon } from "@/components/icons"
import { Button } from "@/components/ui/button"
import { getT } from "@/lib/i18n/server"

export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getT()
  return pageMeta(t("about.metaTitle"), t("about.metaDesc"), "/about", locale)
}

export default async function AboutPage() {
  const { t } = await getT()
  const principles = [
    { icon: SparkIcon, title: t("about.p1Title"), text: t("about.p1Text") },
    { icon: Compass, title: t("about.p2Title"), text: t("about.p2Text") },
    { icon: ShieldCheck, title: t("about.p3Title"), text: t("about.p3Text") },
    { icon: HeartHandshake, title: t("about.p4Title"), text: t("about.p4Text") },
  ]
  return (
    <LegalShell>
      <section className="relative overflow-hidden">
        <div className="relative mx-auto max-w-3xl px-5 py-20 text-center sm:py-28">
          <span className="inline-flex items-center gap-1.5 rounded-full border bg-subtle/60 px-3 py-1 text-xs font-medium">
            <SparkIcon filled className="size-3.5" />
            {t("about.badge")}
          </span>
          <h1 className="mt-5 text-4xl leading-[1.05] font-semibold tracking-[-0.04em] sm:text-[56px]">
            {t("about.title")}
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-[17px] leading-relaxed text-muted-foreground">
            {t("about.intro")}
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <TryLumynButton />
            <Button asChild size="lg" variant="outline" className="public-glass-button rounded-full px-6">
              <Link href="/guidelines">{t("about.guidelines")}</Link>
            </Button>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-5 py-16 sm:py-20">
        <h2 className="text-2xl font-semibold tracking-[-0.03em]">{t("about.beliefTitle")}</h2>
        <p className="mt-2 max-w-xl text-[15px] text-muted-foreground">
          {t("about.beliefDesc")}
        </p>
        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          {principles.map((p) => (
            <div key={p.title} className="rounded-2xl border bg-subtle/40 p-5 transition-colors hover:bg-subtle/70">
              <span className="grid size-10 place-items-center rounded-xl border bg-background">
                <p.icon className="size-5 text-brand" />
              </span>
              <h3 className="mt-4 text-[15px] font-semibold">{p.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{p.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="border-t border-border/60 bg-subtle/30">
        <div className="mx-auto grid max-w-5xl gap-10 px-5 py-16 sm:py-20 lg:grid-cols-[1fr_320px]">
          <div>
            <h2 className="text-2xl font-semibold tracking-[-0.03em]">{t("about.teamTitle")}</h2>
            <div className="mt-4 max-w-xl space-y-4 text-[15px] leading-relaxed text-muted-foreground">
              <p>
                {t("about.teamP1a")} <Link href="/terms" className="text-foreground underline underline-offset-4">{t("about.teamTerms")}</Link>.
              </p>
              <p>{t("about.teamP2")}</p>
            </div>
          </div>
          <div className="h-fit rounded-2xl border bg-background p-5">
            <p className="flex items-center gap-2 text-sm font-semibold">
              <Eye className="size-4 text-brand" /> {t("about.commitTitle")}
            </p>
            <ul className="mt-3 space-y-2 text-sm leading-relaxed text-muted-foreground">
              <li>{t("about.commit1")}</li>
              <li>{t("about.commit2")}</li>
              <li>{t("about.commit3")}</li>
              <li>{t("about.commit4")}</li>
            </ul>
          </div>
        </div>
      </section>
    </LegalShell>
  )
}

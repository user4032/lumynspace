import type { Metadata } from "next"
import Image from "@/components/media-image"
import Link from "next/link"
import { Suspense } from "react"
import { Lock } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { PageHeader } from "@/components/layout/page-header"
import { CommunityIcon } from "@/components/community-icon"
import { CreateCommunityButton } from "@/components/create-community"
import { articlePlainText } from "@/lib/article-markdown"
import { communities } from "@/lib/mock-data"
import { formatCount } from "@/lib/format"
import { isMockMode } from "@/lib/env"
import { listCommunities } from "@/lib/queries"
import type { Community } from "@/types"
import { getT } from "@/lib/i18n/server"
import type { Translator } from "@/lib/i18n/server"
import type { Locale } from "@/lib/i18n/config"

export const metadata: Metadata = { title: "Спільноти" }

async function LiveCommunities() {
  const { mine, recommended } = await listCommunities()
  const { t, tp, locale } = await getT()
  return <CommunityLists mine={mine} recommended={recommended} t={t} tp={tp} locale={locale} />
}

export default async function CommunitiesPage() {
  const { t, tp, locale } = await getT()
  return (
    <>
      <PageHeader title={t("communities.title")} subtitle={t("communities.subtitle")}>
        <div className="absolute top-3 right-4">
          <CreateCommunityButton />
        </div>
      </PageHeader>

      {isMockMode ? (
        <CommunityLists mine={communities.filter((c) => c.role)} recommended={communities.filter((c) => !c.role)} t={t} tp={tp} locale={locale} />
      ) : (
        <Suspense fallback={<div className="space-y-2 p-4" aria-hidden><div className="shimmer h-16 rounded-lg" /><div className="shimmer h-16 rounded-lg" /></div>}>
          <LiveCommunities />
        </Suspense>
      )}
    </>
  )
}

function CommunityLists({ mine, recommended, t, tp, locale }: { mine: Community[]; recommended: Community[]; t: Translator["t"]; tp: Translator["tp"]; locale: Locale }) {
  if (!mine.length && !recommended.length) {
    return <p className="px-4 py-16 text-center text-sm text-muted-foreground">{t("communities.empty")}</p>
  }
  return (
    <>
      <section className="border-b p-4">
        <h2 className="mb-3 text-sm font-semibold tracking-tight">{t("communities.mine")}</h2>
        {mine.length === 0 && <p className="text-sm text-muted-foreground">{t("communities.noneJoined")}</p>}
        <ul className="divide-y rounded-lg border empty:hidden">
          {mine.map((c) => (
            <li key={c.id}>
              <Link href={`/c/${c.slug}`} className="flex items-center gap-3 px-3 py-3 transition-colors first:rounded-t-lg last:rounded-b-lg hover:bg-subtle">
                <CommunityIcon community={c} />
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 text-sm font-medium">
                    {c.name} {c.isPrivate && <Lock className="size-3 text-muted-foreground" />}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">{articlePlainText(c.description)}</p>
                </div>
                {c.role && c.role !== "member" && <Badge variant="outline">{t(c.role === "owner" ? "communities.role.owner" : c.role === "admin" ? "communities.role.admin" : "communities.role.mod")}</Badge>}
                <span className="hidden font-mono text-xs text-muted-foreground tabular sm:inline">{formatCount(c.members, locale)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {recommended.length > 0 && (
      <section className="p-4">
        <h2 className="mb-3 text-sm font-semibold tracking-tight">{t("communities.recommended")}</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {recommended.map((c) => (
            <Link key={c.id} href={`/c/${c.slug}`} className="group overflow-hidden rounded-lg border transition-colors hover:border-input">
              <div className="relative h-20 bg-muted">
                {c.coverUrl && <Image src={c.coverUrl} alt="" fill sizes="300px" className="object-cover opacity-90 transition-transform duration-500 group-hover:scale-105" />}
              </div>
              <div className="p-3">
                <CommunityIcon community={c} className="-mt-8 size-10 ring-4 ring-background" />
                <p className="mt-2 text-sm font-semibold">{c.name}</p>
                <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground">{articlePlainText(c.description)}</p>
                <p className="mt-2 font-mono text-[11px] text-muted-foreground">
                  {formatCount(c.members, locale)} {tp("communities.members", c.members)}{isMockMode && ` · ${c.postsPerDay} ${t("communities.perDay")}`}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </section>
      )}
    </>
  )
}

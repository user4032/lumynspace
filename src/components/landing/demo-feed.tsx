"use client"

import { useState } from "react"
import Link from "next/link"
import { ArrowUpRight, Clapperboard, House } from "lucide-react"
import { PublicHeader } from "@/components/public-header"
import { PublicFooter } from "@/components/public-footer"
import { Button } from "@/components/ui/button"
import { PostCard } from "@/components/feed/post-card"
import { FeedTabs } from "@/components/feed/feed"
import { ClipsFeed } from "@/components/clips/clips-feed"
import type { FeedTab } from "@/types"
import { demoClips, demoFeedPosts } from "@/lib/demo-posts"
import { cn } from "@/lib/utils"

export function DemoFeed() {
  const [section, setSection] = useState<"feed" | "clips">("feed")
  const [tab, setTab] = useState<FeedTab>("for-you")
  const items = tab === "for-you" ? demoFeedPosts : demoFeedPosts.filter(post => post.author.username !== "daria.ux")
  return (
    <div className="flex min-h-dvh flex-col">
      <PublicHeader />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 md:py-12">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight">Спробуйте Lumyn</h1>
            <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">Погортайте стрічку, відкрийте фото або кліп і спробуйте дати світло. Дії в демо видно лише вам.</p>
          </div>
          <Button size="sm" variant="outline" asChild><Link href="/welcome#waitlist">Приєднатися <ArrowUpRight /></Link></Button>
        </div>
        <div className="grid items-start gap-4 md:grid-cols-[176px_minmax(0,1fr)]">
          <nav aria-label="Розділи демо" className="flex gap-1 rounded-xl bg-subtle p-1 md:sticky md:top-20 md:flex-col md:p-2">
            {([
              { id: "feed", title: "Стрічка", icon: House },
              { id: "clips", title: "Кліпи", icon: Clapperboard },
            ] as const).map(({ id, title, icon: Icon }) => (
              <button key={id} type="button" aria-pressed={section === id} onClick={() => setSection(id)} className={cn("flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm md:justify-start", section === id ? "bg-card font-medium" : "text-muted-foreground hover:text-foreground")}>
                <Icon className="size-4" aria-hidden /> {title}
              </button>
            ))}
          </nav>
          {section === "feed" ? (
            <section aria-label="Пробна стрічка" className="min-w-0 rounded-2xl border bg-background py-3">
              <div className="mx-3 mb-3"><FeedTabs value={tab} onChange={setTab} /></div>
              {items.map(post => <PostCard key={post.id} post={post} preview />)}
            </section>
          ) : (
            <section aria-label="Пробні кліпи" className="h-[min(70dvh,42rem)] min-h-80 min-w-0 overflow-hidden rounded-2xl border">
              <ClipsFeed posts={demoClips} demo embedded />
            </section>
          )}
        </div>
      </main>
      <PublicFooter />
    </div>
  )
}

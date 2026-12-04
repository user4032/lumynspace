"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { motion } from "framer-motion"
import { ArrowRight, Check, ChevronDown, ImageIcon, Loader2, Search, Timer, X } from "lucide-react"
import { Logo } from "@/components/logo"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { SparkIcon } from "@/components/icons"
import { LightButton } from "@/components/feed/light-button"
import { Slider } from "@/components/ui/slider"
import { checkHandle, reserveHandle } from "@/lib/actions/viewer"
import { useT } from "@/lib/i18n/context"
import { cn } from "@/lib/utils"
import { GLOW } from "@/lib/glow"
import { PublicAccountProvider, usePublicAccount } from "@/components/public-account"
import { PublicHeader } from "@/components/public-header"
import { useSurfaceMotion } from "@/hooks/use-surface-motion"
import { PostCard } from "@/components/feed/post-card"
import { FeedTabs } from "@/components/feed/feed"
import { UserAvatar } from "@/components/user-avatar"
import { navItems } from "@/components/layout/nav-items"
import type { FeedTab, Post } from "@/types"
import { WelcomeShowcase, WelcomeComparisons, WelcomeFaq } from "./welcome-showcase"

const HANDLE_RE = /^[a-z0-9_]{3,24}$/

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="welcome-section-label">
      {children}
    </p>
  )
}

export function GlowDemo() {
  const t = useT()
  const [lights, setLights] = useState(GLOW.permanentAt - 1)
  const [lit, setLit] = useState(false)
  const [permanent, setPermanent] = useState(false)
  const hours = Math.min(GLOW.baseHours + lights * GLOW.hoursPerLight, GLOW.maxHours)
  const life = permanent ? 1 : hours / GLOW.maxHours
  return (
    <div className="welcome-demo rounded-2xl border bg-card p-4">
      <div className="flex items-center justify-between text-xs">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-glow/15 px-2 py-0.5 font-medium text-glow">
          <SparkIcon filled className="size-3" /> {t("welcome.glow.light")}
        </span>
        <span className="inline-flex items-center gap-1 font-mono text-muted-foreground">
          <Timer className="size-3" /> {permanent ? t("welcome.glow.permanent") : t("welcome.glow.remaining", { hours })}
        </span>
      </div>
      <p className="mt-3 text-[15px] leading-relaxed">
        {t("welcome.glow.explanation", { base: GLOW.baseHours, step: GLOW.hoursPerLight, threshold: GLOW.permanentAt })}
      </p>
      <div className="mt-3 h-1 overflow-hidden rounded-full bg-muted">
        <motion.div className="h-full rounded-full bg-glow" animate={{ width: `${life * 100}%` }} transition={{ type: "spring", stiffness: 200, damping: 25 }} />
      </div>
      <div className="mt-3 flex items-center gap-3 text-muted-foreground">
        <LightButton
          lit={lit}
          count={lights}
          onToggle={() => {
            const next = lit ? lights - 1 : lights + 1
            setLit(!lit)
            setLights(next)
            if (next >= GLOW.permanentAt) setPermanent(true)
          }}
        />
        <span className="text-xs">{permanent ? t("welcome.glow.demoPermanent") : t("welcome.glow.demoHint", { count: GLOW.permanentAt })}</span>
      </div>
    </div>
  )
}

function TunerDemo() {
  const t = useT()
  const [social, setSocial] = useState(0.5)
  const friends = Math.round(85 - social * 70)
  const recs = 100 - friends
  return (
    <div className="welcome-demo rounded-2xl border bg-card p-4">
      <p className="text-sm font-medium">{t("welcome.tuner.title")}</p>
      <div className="mt-4 flex items-center gap-3 text-xs text-muted-foreground">
        <span className={cn(social < 0.5 && "text-foreground")}>{t("welcome.tuner.friends")}</span>
        <Slider value={[social]} min={0} max={1} step={0.01} onValueChange={([v]) => setSocial(v)} aria-label={t("welcome.tuner.aria")} className="flex-1" />
        <span className={cn(social > 0.5 && "text-foreground")}>{t("welcome.tuner.new")}</span>
      </div>
      <div className="mt-4 flex h-8 overflow-hidden rounded-full text-[11px] font-medium">
        <motion.div className="flex items-center justify-center bg-foreground text-background" animate={{ width: `${friends}%` }} transition={{ type: "spring", stiffness: 260, damping: 30 }}>
          {t("welcome.tuner.friendsPct", { count: friends })}
        </motion.div>
        <motion.div className="flex items-center justify-center bg-brand text-brand-foreground" animate={{ width: `${recs}%` }} transition={{ type: "spring", stiffness: 260, damping: 30 }}>
          {t("welcome.tuner.newPct", { count: recs })}
        </motion.div>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">{t("welcome.tuner.note")}</p>
    </div>
  )
}

const HERO = [
  { handle: "olena", nameKey: "welcome.hero.name1", textKey: "welcome.hero.text1", hue: "#b86682", lights: 24, hoursKey: "welcome.hero.hours1" },
  { handle: "maksym_dev", nameKey: "welcome.hero.name2", textKey: "welcome.hero.text2", hue: "#477ea4", lights: 25, hoursKey: "welcome.hero.hours2" },
  { handle: "sofia.codes", nameKey: "welcome.hero.name3", textKey: "welcome.hero.text3", hue: "#438b7a", lights: 3, hoursKey: "welcome.hero.hours3" },
] as const

const previewNav = ["/", "/messages", "/explore", "/clips", "/projects", "/bookmarks"]

function welcomePosts(t: ReturnType<typeof useT>): Post[] {
  return HERO.map((example, index) => ({
    id: "welcome-example-" + example.handle,
    author: { id: "welcome-author-" + example.handle, username: example.handle, name: t(example.nameKey), bio: "", status: "", joinedAt: "2026-01-01T12:00:00.000Z", followers: 0, following: 0, postsCount: 0, accentColor: example.hue },
    content: t(example.textKey), media: [], createdAt: "2026-11-23T12:" + String(12 + index * 8).padStart(2,"0") + ":00.000Z",
    lights: example.lights, lit: false, replies: index + 2, reposts: index, reposted: false, views: 120 + index * 21, mode: "permanent", audience: "public",
  }))
}

function HeroPreview() {
  const t = useT()
  const [tab, setTab] = useState<FeedTab>("for-you")
  const examples = welcomePosts(t)
  const viewer = examples[0].author
  const shown = tab === "for-you" ? examples : examples.filter((_, index) => index !== 1)
  return <figure data-surface-reveal className="welcome-preview" aria-label={t("welcome.preview.aria")}>
    <div className="welcome-preview-frame"><div className="welcome-preview-window">
      <div className="welcome-preview-toolbar">
        <Logo />
        <span className="welcome-preview-search"><Search aria-hidden />{t("nav.searchPlaceholder")}</span>
        <Link href="/demo">{t("welcome.preview.try")} <ArrowRight aria-hidden /></Link>
      </div>
      <div className="welcome-preview-body">
        <aside className="welcome-preview-rail" aria-hidden="true">
          <div className="welcome-preview-nav">
            {previewNav.map(href => {
              const item = navItems.find(item => item.href === href)
              return item && <span className={href === "/" ? "is-current" : undefined} key={href}><item.icon />{t(item.labelKey)}</span>
            })}
          </div>
          <div className="welcome-preview-account"><UserAvatar user={viewer} size="sm" /><span><strong>{viewer.name}</strong><span>@{viewer.username}</span></span></div>
        </aside>
        <div className="welcome-preview-feed">
          <FeedTabs value={tab} onChange={setTab} />
          <div className="welcome-preview-composer" aria-hidden="true">
            <UserAvatar user={viewer} size="sm" /><span>{t("composer.placeholder")}</span><ImageIcon />
          </div>
          <div className="welcome-real-feed">{shown.map(post => <PostCard key={post.id} post={post} preview />)}</div>
        </div>
        <aside className="welcome-preview-people" aria-hidden="true">
          <div>
            <h3>{t("rail.now")}</h3>
            {examples.slice(1).map(({ author }) => <div className="welcome-preview-account" key={author.id}>
              <UserAvatar user={author} size="sm" /><span><strong>{author.name}</strong><span>@{author.username}</span></span>
            </div>)}
          </div>
        </aside>
      </div>
    </div></div>
    <figcaption>{t("welcome.preview.caption")}</figcaption>
  </figure>
}

function FeaturedMoment() {
  const t = useT()
  const example = welcomePosts(t)[0]
  const post: Post = {
    ...example,
    id: "welcome-featured-cat",
    content: t("welcome.cat.caption"),
    media: [{ type: "image", url: "/mock/welcome-cat.jpg", alt: t("welcome.cat.alt"), width: 184, height: 184 }],
  }
  return <figure className="welcome-moment">
    <PostCard post={post} preview />
  </figure>
}

function Waitlist() {
  const t = useT()
  const [handle, setHandle] = useState("")
  const [email, setEmail] = useState("")
  const [state, setState] = useState<"idle" | "checking" | "free" | "taken" | "bad">("idle")
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const checkId = useRef(0)

  useEffect(() => {
    const h = handle.trim().toLowerCase()
    const id = ++checkId.current
    if (!h || !HANDLE_RE.test(h)) {
      const timer = setTimeout(() => id === checkId.current && setState(h ? "bad" : "idle"), 0)
      return () => clearTimeout(timer)
    }
    const t0 = setTimeout(() => id === checkId.current && setState("checking"), 0)
    const timer = setTimeout(async () => {
      setError(null)
      const res = await checkHandle(h, { forReservation: true })
      if (id !== checkId.current) return
      if (res.ok && res.data?.reservedByMe) {
        setState("taken")
        setError(t("waitlist.reservedByMe"))
      } else {
        setState(res.ok && res.data?.available ? "free" : "taken")
      }
    }, 350)
    return () => {
      clearTimeout(t0)
      clearTimeout(timer)
    }
  }, [handle, t])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setBusy(true)
    const res = await reserveHandle(handle, email)
    setBusy(false)
    if (res.ok) setDone(true)
    else setError(res.error ?? t("waitlist.failed"))
  }

  if (done) {
    return (
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="rounded-2xl border bg-card p-6 text-center">
        <span className="mx-auto grid size-12 place-items-center rounded-full bg-close text-black">
          <Check className="size-5" />
        </span>
        <h3 className="mt-4 text-lg font-semibold tracking-tight">{t("waitlist.doneTitle", { handle: handle.toLowerCase() })}</h3>
        <p className="mt-1.5 text-sm text-muted-foreground">{t("waitlist.doneText", { email })}</p>
        <Button asChild className="mt-5 rounded-full">
          <Link href="/onboarding">
            {t("waitlist.haveCode")} <ArrowRight />
          </Link>
        </Button>
      </motion.div>
    )
  }

  return (
    <form id="waitlist" onSubmit={submit} className="rounded-2xl border bg-card p-6">
      <SectionLabel>{t("waitlist.label")}</SectionLabel>
      <h2 className="mt-2 text-2xl font-semibold tracking-[-0.03em]">{t("waitlist.title")}</h2>
      <p className="mt-2 text-sm text-muted-foreground">{t("welcome.inviteHint")} <Link className="underline underline-offset-4" href="/onboarding">{t("welcome.loginCode")}</Link></p>
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <div className="relative">
          <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground">@</span>
          <Input
            required
            value={handle}
            maxLength={24}
            onChange={(e) => setHandle(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))}
            placeholder={t("waitlist.handlePlaceholder")}
            aria-label={t("waitlist.handleAria")}
            className="h-11 pl-8 font-mono"
          />
          <span className="absolute top-1/2 right-3 -translate-y-1/2">
            {state === "checking" && <Loader2 className="size-4 animate-spin text-muted-foreground" />}
            {state === "free" && <Check className="size-4 text-close" />}
            {(state === "taken" || state === "bad") && <X className="size-4 text-destructive" />}
          </span>
        </div>
        <Input
          required
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder={t("waitlist.emailPlaceholder")}
          aria-label={t("waitlist.emailAria")}
          className="h-11"
        />
      </div>
      <p className={cn("mt-2 h-4 text-xs", state === "taken" || state === "bad" ? "text-destructive" : "text-muted-foreground")}>
        {state === "free" && t("waitlist.free")}
        {state === "taken" && t("waitlist.taken")}
        {state === "bad" && t("waitlist.bad")}
      </p>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <Button type="submit" size="lg" disabled={busy || state !== "free"} className="public-glass-button mt-2 w-full rounded-full sm:w-auto">
        {t("waitlist.submit")} {busy ? <Loader2 className="animate-spin" /> : <ArrowRight />}
      </Button>
    </form>
  )
}

export function LandingView() {
  return <PublicAccountProvider><LandingContent /></PublicAccountProvider>
}

export function LandingContent() {
  const content = useRef<HTMLDivElement>(null)
  useSurfaceMotion(content, "welcome")
  const account = usePublicAccount()
  const t = useT()
  const jumps = [
    ["#welcome-x", t("welcome.jump.x")],
    ["#welcome-music", t("welcome.jump.spotify")],
    ["#welcome-drafts", t("welcome.jump.drafts")],
    ["#welcome-devices", t("welcome.jump.qr")],
    ["#welcome-compare", t("welcome.jump.compare")],
  ]
  const principles = [
    { n: "01", title: t("welcome.principle1Title"), body: t("welcome.principle1Body") },
    { n: "02", title: t("welcome.principle2Title"), body: t("welcome.principle2Body") },
    { n: "03", title: t("welcome.principle3Title"), body: t("welcome.principle3Body") },
  ]

  return (
    <div ref={content} className="welcome-page relative isolate min-h-dvh">
        <div aria-hidden className="welcome-atmosphere" />
        <PublicHeader reservationHref="#waitlist"/>

      <section className="welcome-hero" aria-labelledby="welcome-title">
        <div className="welcome-intro">
          <p className="welcome-availability">
            {t("welcome.availability")}
          </p>
          <h1 id="welcome-title">
            {t("welcome.titleTop")}
            <br />
            {t("welcome.titleBottom")}
          </h1>
          <p className="welcome-description">
            {t("welcome.description")}
          </p>
          <div className="welcome-actions">
            {account.status === "signed-in" && <Button asChild size="lg" className="group/enter rounded-full px-6"><Link href="/">{t("welcome.enter")} <ArrowRight className="transition-transform group-hover/enter:translate-x-1 motion-reduce:transition-none" /></Link></Button>}
            {account.status === "guest" && <>
            <Button size="lg" className="public-glass-button rounded-full px-6" asChild>
              <Link href="/demo">{t("welcome.browseFeed")} <ArrowRight /></Link>
            </Button>
            <Button size="lg" variant="secondary" className="welcome-secondary rounded-full px-6" asChild>
              <a href="#waitlist">{t("pub.reserve")}</a>
            </Button>
            </>}
          </div>
        </div>
        <FeaturedMoment />
        <nav className="welcome-jumps" aria-label={t("welcome.jumpsAria")}>{jumps.map(([href, label]) => <a key={href} href={href}>{label}<ChevronDown aria-hidden/></a>)}</nav>
        <HeroPreview />
      </section>

      <section data-surface-reveal className="welcome-principles" aria-label={t("welcome.principlesAria")}>
        {principles.map(f => (
          <div
            key={f.n}
            className="welcome-principle"
          >
            <h2>{f.title}</h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{f.body}</p>
          </div>
        ))}
      </section>

      <WelcomeShowcase/>
      <WelcomeComparisons glow={<GlowDemo/>} tuner={<TunerDemo/>}/>
      <WelcomeFaq/>

      <section data-surface-reveal className="welcome-join">
        {account.status === "guest" && <Waitlist />}
        <p className="mt-4 text-center text-xs text-muted-foreground">
          {t("welcome.joinNote")}{" "}
          <Link href="/demo" className="underline-offset-4 hover:underline">{t("welcome.joinDemo")}</Link>
        </p>
      </section>

      <footer className="flex flex-wrap items-center justify-between gap-4 border-t px-5 py-5 text-xs text-muted-foreground sm:px-8">
  <Logo withWordmark={false} />
  <div className="flex flex-wrap gap-4">
    <Link href="/about" className="hover:text-foreground">{t("footer.about")}</Link>
    <Link href="/download" className="hover:text-foreground">{t("pub.footer.downloadApp")}</Link>
    <Link href="/contact" className="hover:text-foreground">{t("footer.contact")}</Link>
    <Link href="/terms" className="hover:text-foreground">{t("footer.terms")}</Link>
    <Link href="/privacy" className="hover:text-foreground">{t("footer.privacy")}</Link>
    <Link href="/guidelines" className="hover:text-foreground">{t("pub.footer.guidelines")}</Link>
    </div>
  <span>OZHKHVSKI</span>
</footer>
    </div>
  )
}

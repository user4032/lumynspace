"use client"

import { useState, type ReactNode } from "react"
import Link from "next/link"
import { ArrowRight, ArrowRightFromLine, CalendarClock, Check, CheckCheck, ChevronDown, FileJson, Laptop, Music2, QrCode, ShieldCheck, Smartphone } from "lucide-react"
import { PostCard } from "@/components/feed/post-card"
import { MusicNowCard } from "@/components/profile/music-now-card"
import { ProfileBanner } from "@/components/profile/profile-banner"
import { VerifiedBadge } from "@/components/verified-badge"
import { accentVars } from "@/lib/accent"
import { formatCount } from "@/lib/format"
import { UserAvatar } from "@/components/user-avatar"
import { Button } from "@/components/ui/button"
import { usePublicAccount } from "@/components/public-account"
import { useT } from "@/lib/i18n/context"
import { LogoMark } from "@/components/logo"
import { XLogo } from "@/components/icons"
import type { Post, User } from "@/types"

function FeatureLink({ href, children }: { href: string; children: ReactNode }) {
  const account = usePublicAccount()
  return <Link className="welcome-story-link" href={account.status === "signed-in" ? href : `/login?next=${encodeURIComponent(href)}`}>{children}<ArrowRight aria-hidden/></Link>
}

function XSourceLabel({ label }: { label: string }) {
  const [before, after = ""] = label.split("X")
  return <>{before}<XLogo className="welcome-source-logo" /><span className="sr-only">X</span>{after}</>
}

function ImportScene() {
  const t = useT()
  const [after, setAfter] = useState(false)
  const author: User = { id: "welcome-showcase-author", username: "olena", name: t("welcome.showcase.authorName"), bio: t("welcome.music.bio"), status: "", joinedAt: "2026-01-01T12:00:00.000Z", followers: 0, following: 0, postsCount: 0, accentColor: "#609b8b" }
  const example: Post = { id: "welcome-import-example", author, content: t("welcome.showcase.exampleText"), media: [], createdAt: "2026-11-23T12:00:00.000Z", lights: 0, lit: false, replies: 0, reposts: 0, reposted: false, mode: "permanent", audience: "public" }
  return <div className="welcome-scene welcome-import-scene" data-import-scene>
    <div className="welcome-scene-toolbar"><FileJson aria-hidden/><span>{t("welcome.import.toolbar")}</span></div>
    <div className="welcome-scene-switch" aria-label={t("welcome.import.switchAria")}>
      <button type="button" aria-pressed={!after} onClick={() => setAfter(false)}><XSourceLabel label={t("welcome.import.archive")} /></button>
      <button type="button" aria-pressed={after} onClick={() => setAfter(true)}>{t("welcome.import.lumyn")}</button>
    </div>
    <div className="welcome-import-content" data-import-result>
      {after ? <div key="lumyn" data-surface-reveal><div className="welcome-import-result"><Check aria-hidden/>{t("welcome.import.result")}</div><div inert aria-hidden="true"><PostCard post={example}/></div></div> : <div key="archive" data-surface-reveal>
        <div className="welcome-archive-file"><FileJson aria-hidden/><div><strong>tweets.js</strong><span>{t("welcome.import.file")}</span></div><Check aria-hidden/></div>
        <blockquote>{example.content}</blockquote>
        <div className="welcome-import-path"><span className="welcome-import-source"><XLogo /><span className="sr-only">X</span></span><ArrowRight aria-hidden/><LogoMark/><span>Lumyn</span></div>
      </div>}
    </div>
    <p className="welcome-scene-caption">{t("welcome.import.caption")}</p>
  </div>
}

function MusicScene() {
  const t = useT()
  const author: User = { id: "welcome-showcase-author", username: "olena", name: t("welcome.showcase.authorName"), avatarUrl: "/mock/welcome-cat.jpg", coverUrl: "/mock/cover-2.jpg", verified: true, bio: t("welcome.music.bio"), status: "", joinedAt: "2026-01-01T12:00:00.000Z", followers: 8420, following: 410, postsCount: 932, accentColor: "#609b8b" }
  return <div className="welcome-scene welcome-music-scene">
    <div className="welcome-scene-toolbar"><Music2 aria-hidden/><span>{t("welcome.music.toolbar")}</span></div>
    <article className="welcome-profile-preview" aria-label={`${t("nav.profile")} @${author.username}`} style={accentVars(author.accentColor!)}>
      <ProfileBanner style="image" coverUrl={author.coverUrl} photoCaption={`@${author.username}`} />
      <div className="px-4 pb-4">
        <div className="relative z-10 -mt-10 inline-block">
          <UserAvatar user={author} size="2xl" className="size-20 rounded-full ring-4 ring-background" />
        </div>
        <h3 className="mt-3 flex items-center gap-1.5 text-[22px] leading-tight font-semibold tracking-tight">{author.name}<VerifiedBadge className="size-[18px]" /></h3>
        <p className="text-sm text-muted-foreground">@{author.username}</p>
        <p className="mt-3 text-sm leading-relaxed wrap-anywhere">{author.bio}</p>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span><strong className="font-semibold text-foreground">{formatCount(author.postsCount)}</strong> {t("common.posts")}</span>
          <span><strong className="font-semibold text-foreground">{formatCount(author.followers)}</strong> {t("common.followers")}</span>
          <span><strong className="font-semibold text-foreground">{formatCount(author.following)}</strong> {t("common.following")}</span>
        </div>
        <div className="mt-4"><MusicNowCard title={t("welcome.music.track")} artist={t("welcome.music.artist")} image="/mock/photo-1.jpg" time="1:24 / 3:42" progress={38} progressLabel={t("profile.music.progress")} /></div>
      </div>
    </article>
    <div className="welcome-music-path"><span>Spotify</span><ArrowRight aria-hidden/><span>Last.fm</span><ArrowRight aria-hidden/><span>Lumyn</span></div>
    <p className="welcome-scene-caption">{t("welcome.music.caption")}</p>
  </div>
}

function DraftScene() {
  const t = useT()
  return <div className="welcome-scene welcome-draft-scene">
    <div className="welcome-scene-toolbar"><CalendarClock aria-hidden/><span>{t("welcome.drafts.toolbar")}</span></div>
    <div className="welcome-draft-timeline">
      <div className="welcome-draft-row"><span className="welcome-timeline-dot"/><div><span>{t("welcome.drafts.now")}</span><h3>{t("welcome.drafts.nowTitle")}</h3><p>{t("welcome.drafts.nowBody")}</p></div><FileJson aria-hidden/></div>
      <div className="welcome-draft-row"><span className="welcome-timeline-dot is-scheduled"/><div><span>{t("welcome.drafts.scheduled")}</span><h3>{t("welcome.drafts.scheduledTitle")}</h3><p>{t("welcome.drafts.scheduledBody")}</p></div><CalendarClock aria-hidden/></div>
      <div className="welcome-draft-summary"><CheckCheck aria-hidden/><p>{t("welcome.drafts.summaryTop")}<br/><strong>{t("welcome.drafts.summaryBottom")}</strong></p></div>
    </div>
    <p className="welcome-scene-caption">{t("welcome.drafts.caption")}</p>
  </div>
}

function DeviceScene() {
  const t = useT()
  const [state, setState] = useState<"pending" | "approved" | "rejected">("pending")
  return <div className="welcome-scene welcome-device-scene" data-device-demo>
    <div className="welcome-scene-toolbar"><QrCode aria-hidden/><span>{t("welcome.devices.toolbar")}</span></div>
    <div className="welcome-device-card">
      <div className="welcome-device-icons"><Laptop aria-hidden/><ArrowRight aria-hidden/><Smartphone aria-hidden/></div>
      <h3>{t("welcome.devices.question")}</h3><p>{t("welcome.devices.device")}</p>
      <div className="welcome-device-code"><span>{t("welcome.devices.code")}</span><strong>1 0 6 9</strong></div>
      <div className="welcome-device-response" aria-live="polite">
        {state === "pending" ? <div className="welcome-device-actions"><Button type="button" variant="outline" onClick={() => setState("rejected")}>{t("welcome.devices.notMe")}</Button><Button type="button" onClick={() => setState("approved")}>{t("welcome.devices.itsMe")} <Check aria-hidden/></Button></div> : <div data-surface-reveal key={state}><ShieldCheck aria-hidden/><strong>{state === "approved" ? t("welcome.devices.approved") : t("welcome.devices.rejected")}</strong><button type="button" onClick={() => setState("pending")}>{t("welcome.devices.retry")}</button></div>}
      </div>
    </div>
    <p className="welcome-scene-caption">{t("welcome.devices.caption")}</p>
  </div>
}

export function WelcomeShowcase() {
  const t = useT()
  return <section className="welcome-stories" id="welcome-features" aria-labelledby="welcome-stories-title">
    <div data-surface-reveal className="welcome-stories-heading"><p className="welcome-section-label">{t("welcome.feature.label")}</p><h2 id="welcome-stories-title">{t("welcome.feature.titleTop")}<br/>{t("welcome.feature.titleBottom")}</h2><p>{t("welcome.feature.desc")}</p></div>
    <article data-surface-reveal className="welcome-story" id="welcome-x">
      <div className="welcome-story-copy"><p className="welcome-story-kicker"><ArrowRightFromLine aria-hidden/>{t("welcome.x.kicker")}</p><h3>{t("welcome.x.titleTop")}<br/>{t("welcome.x.titleBottom")}</h3><p>{t("welcome.x.desc")}</p><ul><li><Check aria-hidden/>{t("welcome.x.bullet1")}</li><li><Check aria-hidden/>{t("welcome.x.bullet2")}</li><li><Check aria-hidden/>{t("welcome.x.bullet3")}</li></ul><FeatureLink href="/settings/privacy#x-import">{t("welcome.x.link")}</FeatureLink></div>
      <ImportScene/>
    </article>
    <article data-surface-reveal className="welcome-story is-reversed" id="welcome-music">
      <div className="welcome-story-copy"><p className="welcome-story-kicker"><Music2 aria-hidden/>{t("welcome.music.kicker")}</p><h3>{t("welcome.music.titleTop")}<br/>{t("welcome.music.titleBottom")}</h3><p>{t("welcome.music.desc")}</p><p className="welcome-story-note">{t("welcome.music.note")}</p><FeatureLink href="/settings#style">{t("welcome.music.link")}</FeatureLink></div>
      <MusicScene/>
    </article>
    <article data-surface-reveal className="welcome-story" id="welcome-drafts">
      <div className="welcome-story-copy"><p className="welcome-story-kicker"><CalendarClock aria-hidden/>{t("welcome.drafts.kicker")}</p><h3>{t("welcome.drafts.titleTop")}<br/>{t("welcome.drafts.titleBottom")}</h3><p>{t("welcome.drafts.desc")}</p><ul><li><Check aria-hidden/>{t("welcome.drafts.bullet1")}</li><li><Check aria-hidden/>{t("welcome.drafts.bullet2")}</li><li><Check aria-hidden/>{t("welcome.drafts.bullet3")}</li></ul><FeatureLink href="/projects/drafts">{t("welcome.drafts.link")}</FeatureLink></div>
      <DraftScene/>
    </article>
    <article data-surface-reveal className="welcome-story is-reversed" id="welcome-devices">
      <div className="welcome-story-copy"><p className="welcome-story-kicker"><QrCode aria-hidden/>{t("welcome.devices.kicker")}</p><h3>{t("welcome.devices.titleTop")}<br/>{t("welcome.devices.titleBottom")}</h3><p>{t("welcome.devices.desc")}</p><p className="welcome-story-note">{t("welcome.devices.note")}</p><FeatureLink href="/settings/devices">{t("welcome.devices.link")}</FeatureLink></div>
      <DeviceScene/>
    </article>
  </section>
}

export function WelcomeComparisons({ glow, tuner }: { glow: ReactNode; tuner: ReactNode }) {
  const t = useT()
  const [mode, setMode] = useState<"feed" | "posts">("feed")
  const comparisons = {
    feed: {
      names: [t("welcome.compare.feed.following"), t("welcome.compare.feed.foryou")],
      rows: [
        [t("welcome.compare.feed.authors"), t("welcome.compare.feed.authorsFollowing"), t("welcome.compare.feed.authorsForYou")],
        [t("welcome.compare.feed.order"), t("welcome.compare.feed.orderFollowing"), t("welcome.compare.feed.orderForYou")],
        [t("welcome.compare.feed.control"), t("welcome.compare.feed.controlFollowing"), t("welcome.compare.feed.controlForYou")],
      ],
    },
    posts: {
      names: [t("welcome.compare.posts.regular"), t("welcome.compare.posts.glow")],
      rows: [
        [t("welcome.compare.posts.life"), t("welcome.compare.posts.lifeRegular"), t("welcome.compare.posts.lifeGlow")],
        [t("welcome.compare.posts.light"), t("welcome.compare.posts.lightRegular"), t("welcome.compare.posts.lightGlow")],
        [t("welcome.compare.posts.threshold"), t("welcome.compare.posts.thresholdRegular"), t("welcome.compare.posts.thresholdGlow")],
      ],
    },
  }
  const comparison = comparisons[mode]
  return <section data-surface-reveal className="welcome-comparisons" id="welcome-compare" aria-labelledby="welcome-compare-title">
    <div className="welcome-stories-heading"><p className="welcome-section-label">{t("welcome.compare.label")}</p><h2 id="welcome-compare-title">{t("welcome.compare.titleTop")}<br/>{t("welcome.compare.titleBottom")}</h2><p>{t("welcome.compare.desc")}</p></div>
    <div className="welcome-compare-switch" aria-label={t("welcome.compare.switchAria")}><button type="button" aria-pressed={mode === "feed"} onClick={() => setMode("feed")}>{t("welcome.compare.switchFeed")}</button><button type="button" aria-pressed={mode === "posts"} onClick={() => setMode("posts")}>{t("welcome.compare.switchPosts")}</button></div>
    <div className="welcome-compare-layout"><div className="welcome-compare-table"><table><caption className="sr-only">{t("welcome.compare.caption", { names: comparison.names.join(t("welcome.compare.join")) })}</caption><thead><tr><th scope="col">{t("welcome.compare.colWhat")}</th>{comparison.names.map(name => <th scope="col" key={name}>{name}</th>)}</tr></thead><tbody>{comparison.rows.map(([label,first,second]) => <tr key={label}><th scope="row">{label}</th><td>{first}</td><td>{second}</td></tr>)}</tbody></table></div>
      <div className="welcome-compare-demo"><div hidden={mode !== "feed"}>{tuner}</div><div hidden={mode !== "posts"}>{glow}</div></div>
    </div>
  </section>
}

export function WelcomeFaq() {
  const t = useT()
  const items = [
    { questionKey: "welcome.faq.q1", answerKey: "welcome.faq.a1" },
    { questionKey: "welcome.faq.q2", answerKey: "welcome.faq.a2" },
    { questionKey: "welcome.faq.q3", answerKey: "welcome.faq.a3" },
    { questionKey: "welcome.faq.q4", answerKey: "welcome.faq.a4" },
  ] as const
  return <section data-surface-reveal className="welcome-faq" aria-labelledby="welcome-faq-title"><div><p className="welcome-section-label">{t("welcome.faq.label")}</p><h2 id="welcome-faq-title">{t("welcome.faq.title")}</h2></div><div>
    {items.map(({ questionKey, answerKey }) => <details key={questionKey}><summary>{t(questionKey)}<ChevronDown aria-hidden/></summary><p>{t(answerKey)}</p></details>)}
  </div></section>
}

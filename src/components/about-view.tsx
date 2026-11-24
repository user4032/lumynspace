"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { AnimatePresence, motion, useReducedMotion } from "framer-motion"
import { ArrowDown, ArrowRight, Bookmark, Check, CheckCheck, ChevronRight, LockKeyhole, MessageCircle, SlidersHorizontal } from "lucide-react"
import { Button } from "@/components/ui/button"
import { SparkIcon } from "@/components/icons"
import { Logo, LogoMark } from "@/components/logo"
import { PostCard } from "@/components/feed/post-card"
import { ProfileView } from "@/components/profile/profile-view"
import { UserAvatar } from "@/components/user-avatar"
import type { Post, User } from "@/types"
import { TryLumynButton } from "@/components/public-account"
import { useT } from "@/lib/i18n/context"
import { useSurfaceMotion } from "@/hooks/use-surface-motion"

const PRINCIPLES = ["light", "feed", "privacy", "calm"] as const
const EASE = [.22, 1, .36, 1] as const

function Avatar({ letter, small = false }: { letter: string; small?: boolean }) {
  return <span aria-hidden="true" className={`about-avatar${small ? " is-small" : ""}`}>{letter}</span>
}

function LightControl() {
  const t = useT()
  const [lit, setLit] = useState(false)
  const reduced = useReducedMotion()
  return <button type="button" className="about-light" aria-label={t("welcome.glow.light")} aria-pressed={lit} onClick={() => setLit(!lit)}>
    <motion.span animate={{ rotate: lit ? 90 : 0 }} transition={{ duration: reduced ? 0 : .35, ease: EASE }}><SparkIcon filled={lit}/></motion.span>
    <span className="about-light-count" aria-hidden="true">{lit ? 25 : 24}</span>
    <span className="sr-only" aria-live="polite">{lit ? t("about.scene.thanks") : t("about.scene.lightHint")}</span>
  </button>
}

function PostPreview({ photo = false }: { photo?: boolean }) {
  const t = useT()
  if (photo) {
    const post: Post = {
      id: "about-preview-post", author: sceneProfile(t("welcome.hero.name1"), "olena"),
      content: t("about.scene.photoText"),
      media: [{ type: "image", url: "/mock/post-1.jpg", alt: t("about.scene.photoAlt"), width: 1200, height: 800 }],
      createdAt: "2026-11-24T12:24:00.000Z", lights: 24, lit: false, replies: 3, reposts: 0, reposted: false, mode: "permanent", audience: "public",
    }
    return <div inert aria-hidden="true" className="about-native-post"><PostCard post={post}/></div>
  }
  return <article className="about-post">
    <div className="about-person"><Avatar letter={t("welcome.hero.name1").slice(0, 1)}/><div><strong>{t("welcome.hero.name1")}</strong><span>@olena · 12:24</span></div><SparkIcon/></div>
    <p>{t(photo ? "about.scene.photoText" : "welcome.hero.text1")}</p>
    <div className="about-post-actions"><LightControl/><span aria-hidden="true"><MessageCircle/> 3</span><Bookmark aria-hidden="true"/></div>
  </article>
}

function sceneProfile(name: string, username: string): User {
  return { id: `about-preview-${username}`, username, name, bio: "", status: "", joinedAt: "2026-10-24T12:00:00.000Z", followers: 28, following: 16, postsCount: 12, accentColor: "#b48d6b", bannerStyle: "image", coverUrl: "/mock/cover-2.jpg" }
}

function ProductScene() {
  const t = useT()
  const profile = sceneProfile(t("welcome.hero.name3"), "sofia.codes")
  profile.bio = t("about.scene.profileStatus")
  const chatUser = sceneProfile(t("welcome.hero.name2"), "maksym_dev")
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!ref.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const animations: Animation[] = []
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return
      observer.disconnect()
      ref.current?.querySelectorAll<HTMLElement>("[data-about-card]").forEach((card, index) => animations.push(card.animate(
        [{ opacity: 0, translate: "0 32px", rotate: "-8deg", scale: ".96" }, { opacity: 1, translate: "0 0", rotate: "0deg", scale: "1" }],
        { id: "lumyn-about-scene", duration: 800, delay: index * 100, easing: "cubic-bezier(.22,1,.36,1)", fill: "backwards" }
      )))
    }, { threshold: .18 })
    observer.observe(ref.current)
    return () => { observer.disconnect(); animations.forEach(animation => animation.cancel()) }
  }, [])
  return <div ref={ref} className="about-scene" aria-label={t("about.scene.aria")}>
    <div data-about-card className="about-scene-profile" inert aria-hidden="true"><div className="about-native-profile"><ProfileView user={profile} isMe={false} posts={[]} friends={[]} photos={[]} communities={[]}/></div></div>
    <div data-about-card className="about-scene-post"><PostPreview photo/></div>
    <div data-about-card className="about-scene-chat"><div className="about-person"><UserAvatar user={chatUser} size="sm"/><strong>{t("welcome.hero.name2")}</strong><MessageCircle aria-hidden="true"/></div><p>{t("about.scene.message")}</p><p className="about-chat-reply">{t("about.scene.reply")} <CheckCheck aria-hidden="true"/></p></div>
  </div>
}

function PrinciplePreview({ active }: { active: number }) {
  const t = useT()
  const [mix, setMix] = useState(50)
  const [close, setClose] = useState(true)
  const [quiet, setQuiet] = useState(false)
  if (active === 0) return <div><p className="about-preview-label"><SparkIcon/>{t("about.p1Title")}</p><PostPreview/><p className="about-proof-note">{t("about.scene.lightHint")}</p></div>
  if (active === 1) return <div className="about-proof-feed"><p className="about-preview-label"><SlidersHorizontal/>{t("welcome.tuner.title")}</p><div className="about-feed-tabs"><span>{t("about.scene.forYou")}</span><span>{t("about.scene.following")}</span></div><label htmlFor="about-feed-mix">{t("about.scene.mixLabel")}</label><input id="about-feed-mix" type="range" min="0" max="100" value={mix} onChange={event => setMix(Number(event.target.value))}/><div className="about-range-labels"><span>{t("welcome.tuner.friends")}</span><span>{t("welcome.tuner.new")}</span></div><div className="about-mix-preview" style={{ "--about-mix": mix / 100 } as React.CSSProperties}><span>{t("welcome.tuner.friends")}</span><span>{t("welcome.tuner.new")}</span></div><p className="about-proof-note">{t("about.scene.mixNote")}</p></div>
  if (active === 2) return <div><p className="about-preview-label"><LockKeyhole/>{t("about.scene.audience")}</p><div className="about-audience-card"><Avatar letter={t("welcome.hero.name1").slice(0, 1)}/><p>{t("about.scene.privatePost")}</p></div><div className="about-audience-options" role="group" aria-label={t("about.scene.audience")}><button type="button" aria-pressed={!close} onClick={() => setClose(false)}>{t("about.scene.everyone")}{!close && <Check/>}</button><button type="button" aria-pressed={close} onClick={() => setClose(true)}>{t("nav.closeFriends")}{close && <Check/>}</button></div><p className="about-proof-note">{t("about.scene.audienceNote")}</p></div>
  return <div><p className="about-preview-label"><CheckCheck/>{t("about.scene.yourPace")}</p><div className="about-caught-up"><Check/><strong>{t("about.scene.caughtUp")}</strong><p>{t("about.scene.caughtUpText")}</p></div><button type="button" className="about-quiet-toggle" aria-pressed={quiet} onClick={() => setQuiet(!quiet)}><span>{t("about.scene.focus")}</span><span aria-hidden="true" className="about-quiet-switch"><span/></span></button><p className="about-proof-note" aria-live="polite">{t(quiet ? "about.scene.focusOn" : "about.scene.focusHint")}</p></div>
}

export function AboutView() {
  const t = useT()
  const root = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState(0)
  const reduced = useReducedMotion()
  useSurfaceMotion(root, "/about")
  const titles = [t("about.p1Title"), t("about.p2Title"), t("about.p3Title"), t("about.p4Title")]
  const descriptions = [t("about.p1Text"), t("about.p2Text"), t("about.p3Text"), t("about.p4Text")]
  return <div ref={root} className="about-page">
    <section className="about-hero" aria-labelledby="about-title">
      <div className="about-hero-copy"><p className="about-eyebrow">{t("about.badge")}</p><h1 id="about-title">{t("about.title")}</h1><p className="about-hero-description">{t("about.storyIntro")}</p><div className="about-actions"><TryLumynButton/><Button asChild size="lg" variant="outline" className="public-glass-button rounded-full px-6"><Link href="/guidelines">{t("about.guidelines")}</Link></Button></div><a className="about-scroll-link" href="#about-principles">{t("about.seePrinciples")}<ArrowDown aria-hidden="true"/></a></div>
      <ProductScene/>
    </section>
    <section id="about-principles" className="about-principles" aria-labelledby="about-principles-title">
      <div data-surface-reveal className="about-section-heading"><p className="about-eyebrow">Lumyn</p><h2 id="about-principles-title">{t("about.beliefTitle")}</h2><p>{t("about.beliefDesc")}</p></div>
      <div data-surface-reveal className="about-principles-body"><div className="about-principles-list" role="tablist" aria-label={t("about.beliefTitle")} aria-orientation="vertical">{PRINCIPLES.map((id, index) => <button key={id} type="button" role="tab" id={`about-tab-${id}`} aria-selected={active === index} aria-controls="about-principle-panel" tabIndex={active === index ? 0 : -1} onClick={() => setActive(index)} onKeyDown={event => {
        let next = active
        if (event.key === "ArrowDown") next = (active + 1) % 4
        else if (event.key === "ArrowUp") next = (active + 3) % 4
        else if (event.key === "Home") next = 0
        else if (event.key === "End") next = 3
        else return
        event.preventDefault();setActive(next);document.getElementById(`about-tab-${PRINCIPLES[next]}`)?.focus()
      }}><span className="about-principle-title">{titles[index]}<ChevronRight aria-hidden="true"/></span><span className="about-principle-text">{descriptions[index]}</span></button>)}</div><div className="about-proof" role="tabpanel" id="about-principle-panel" aria-labelledby={`about-tab-${PRINCIPLES[active]}`}><AnimatePresence mode="wait" initial={false}><motion.div key={active} initial={{ opacity: reduced ? 1 : 0, y: reduced ? 0 : 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: reduced ? 1 : 0 }} transition={{ duration: reduced ? 0 : .18, ease: EASE }}><PrinciplePreview active={active}/></motion.div></AnimatePresence></div></div>
    </section>
    <section data-surface-reveal className="about-team" aria-labelledby="about-team-title"><div><p className="about-eyebrow">{t("about.teamLabel")}</p><h2 id="about-team-title">{t("about.teamTitle")}</h2><div className="about-team-copy"><p>{t("about.teamP1a")} <Link href="/terms">{t("about.teamTerms")}</Link>.</p><p>{t("about.teamP2")}</p></div><Link href="/contact#support" className="about-text-link">{t("about.writeTeam")}<ArrowRight aria-hidden="true"/></Link></div><div className="about-promises"><Logo/><h3>{t("about.commitTitle")}</h3><ul>{(["about.commit1", "about.commit2", "about.commit3", "about.commit4"] as const).map(key => <li key={key}><Check aria-hidden="true"/><span>{t(key)}</span></li>)}</ul><Link href="/privacy" className="about-text-link">{t("footer.privacy")}<ArrowRight aria-hidden="true"/></Link></div></section>
    <section data-surface-reveal className="about-invite" aria-labelledby="about-invite-title"><div><p>{t("about.inviteLabel")}</p><h2 id="about-invite-title">{t("about.inviteTitle")}</h2><div className="about-actions"><Button asChild size="lg" className="rounded-full"><Link href="/welcome">{t("pub.try")}<ArrowRight aria-hidden="true"/></Link></Button><Link href="/updates" className="about-text-link">{t("about.followProgress")}<ArrowRight aria-hidden="true"/></Link></div></div><LogoMark className="about-invite-mark"/></section>
  </div>
}

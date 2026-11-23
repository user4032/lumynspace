"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { motion } from "framer-motion"
import { ArrowRight, ArrowRightFromLine, Bookmark, CalendarClock, Check, FolderKanban, Home, Loader2, MessageCircle, Music2, QrCode, Timer, X } from "lucide-react"
import { Logo } from "@/components/logo"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { SparkIcon } from "@/components/icons"
import { LightButton } from "@/components/feed/light-button"
import { Slider } from "@/components/ui/slider"
import { checkHandle, reserveHandle } from "@/lib/actions/viewer"
import { cn } from "@/lib/utils"
import { GLOW } from "@/lib/glow"
import { PublicAccountProvider, usePublicAccount } from "@/components/public-account"
import { PublicHeader } from "@/components/public-header"
import { useSurfaceMotion } from "@/hooks/use-surface-motion"
import { PostCard } from "@/components/feed/post-card"
import type { Post } from "@/types"

const HANDLE_RE = /^[a-z0-9_]{3,24}$/

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="welcome-section-label">
      {children}
    </p>
  )
}

export function GlowDemo() {
  const [lights, setLights] = useState(GLOW.permanentAt - 1)
  const [lit, setLit] = useState(false)
  const [permanent, setPermanent] = useState(false)
  const hours = Math.min(GLOW.baseHours + lights * GLOW.hoursPerLight, GLOW.maxHours)
  const life = permanent ? 1 : hours / GLOW.maxHours
  return (
    <div className="welcome-demo rounded-2xl border bg-card p-4">
      <div className="flex items-center justify-between text-xs">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-glow/15 px-2 py-0.5 font-medium text-glow">
          <SparkIcon filled className="size-3" /> Світло
        </span>
        <span className="inline-flex items-center gap-1 font-mono text-muted-foreground">
          <Timer className="size-3" /> {permanent ? "Постійний допис" : `ще ${hours} год`}
        </span>
      </div>
      <p className="mt-3 text-[15px] leading-relaxed">
        Glow — добровільний тимчасовий формат: {GLOW.baseHours} години від публікації, +{GLOW.hoursPerLight} година за світло, а за {GLOW.permanentAt} світел допис стає постійним. Звичайні дописи зберігаються без умов.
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
        <span className="text-xs">{permanent ? "Демо: допис став постійним" : "Демо: дайте 25-те світло"}</span>
      </div>
    </div>
  )
}

function TunerDemo() {
  const [social, setSocial] = useState(0.5)
  const friends = Math.round(85 - social * 70)
  const recs = 100 - friends
  return (
    <div className="welcome-demo rounded-2xl border bg-card p-4">
      <p className="text-sm font-medium">Стрічка, яку крутите ви</p>
      <div className="mt-4 flex items-center gap-3 text-xs text-muted-foreground">
        <span className={cn(social < 0.5 && "text-foreground")}>друзі</span>
        <Slider value={[social]} min={0} max={1} step={0.01} onValueChange={([v]) => setSocial(v)} aria-label="Друзі чи рекомендації" className="flex-1" />
        <span className={cn(social > 0.5 && "text-foreground")}>нове</span>
      </div>
      <div className="mt-4 flex h-8 overflow-hidden rounded-full text-[11px] font-medium">
        <motion.div className="flex items-center justify-center bg-foreground text-background" animate={{ width: `${friends}%` }} transition={{ type: "spring", stiffness: 260, damping: 30 }}>
          друзі {friends}%
        </motion.div>
        <motion.div className="flex items-center justify-center bg-brand text-brand-foreground" animate={{ width: `${recs}%` }} transition={{ type: "spring", stiffness: 260, damping: 30 }}>
          нове {recs}%
        </motion.div>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">Умовний приклад балансу, а не точні частки дописів. У «Для тебе» також можна обирати між текстом і медіа та дивитися пояснення рекомендацій.</p>
    </div>
  )
}

const HERO = [
  { name: "Олена", handle: "olena", hue: "#b86682", text: "Зібрала токени кольорів — інтерфейс одразу став спокійнішим.", lights: 24, hours: "Glow · ще 47 год" },
  { name: "Максим", handle: "maksym_dev", hue: "#477ea4", text: "Показую першу версію проєкту — буду радий конструктивному відгуку.", lights: 25, hours: "Постійний допис" },
  { name: "Софія", handle: "sofia.codes", hue: "#438b7a", text: "О 3 ночі нарешті зрозуміла рекурсію. Ділюся, поки не забула.", lights: 3, hours: "Glow · ще 6 год" },
]

function HeroPreview() {
  const examples: Post[] = HERO.map((example, index) => ({
    id: "welcome-example-" + example.handle,
    author: { id: "welcome-author-" + example.handle, username: example.handle, name: example.name, bio: "", status: "", joinedAt: "2026-01-01T12:00:00.000Z", followers: 0, following: 0, postsCount: 0, accentColor: example.hue },
    content: example.text, media: [], createdAt: "2026-11-23T12:" + String(12 + index * 8).padStart(2,"0") + ":00.000Z",
    lights: example.lights, lit: false, replies: index + 2, reposts: index, reposted: false, mode: "permanent", audience: "public",
  }))
  return <figure data-surface-reveal className="welcome-preview" aria-label="Приклад справжніх карток стрічки Lumyn">
    <div className="welcome-preview-frame"><div className="welcome-preview-window">
      <div className="welcome-preview-toolbar"><Logo/><span>Стрічка Lumyn</span><Link href="/demo">Спробувати <ArrowRight aria-hidden/></Link></div>
      <div className="welcome-preview-body">
        <aside className="welcome-preview-rail" aria-hidden="true">
          <div className="welcome-preview-nav"><span className="is-current"><Home/>Головна</span><span><MessageCircle/>Повідомлення</span><span><FolderKanban/>Проєкти</span><span><Bookmark/>Збережені</span></div>
          <div className="welcome-preview-note"><SparkIcon filled/><h3>Світло замість лайків</h3><p>Подякуйте автору за думку, яку хочеться підтримати.</p></div>
        </aside>
        <div className="welcome-preview-feed">
          <div className="welcome-preview-feed-heading"><span>Підписки</span><span>Ваше коло, у вашому темпі</span></div>
          <div inert className="welcome-real-feed" aria-hidden="true">{examples.map(post => <PostCard key={post.id} post={post}/>)}</div>
        </div>
      </div>
    </div></div>
    <figcaption>Справжні картки стрічки · демонстраційні дописи</figcaption>
  </figure>
}

function Waitlist() {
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
      const t = setTimeout(() => id === checkId.current && setState(h ? "bad" : "idle"), 0)
      return () => clearTimeout(t)
    }
    const t0 = setTimeout(() => id === checkId.current && setState("checking"), 0)
    const t = setTimeout(async () => {
      setError(null)
      const res = await checkHandle(h, { forReservation: true })
      if (id !== checkId.current) return
      if (res.ok && res.data?.reservedByMe) {
        setState("taken")
        setError("Цей нік уже заброньовано на вашу пошту")
      } else {
        setState(res.ok && res.data?.available ? "free" : "taken")
      }
    }, 350)
    return () => {
      clearTimeout(t0)
      clearTimeout(t)
    }
  }, [handle])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setBusy(true)
    const res = await reserveHandle(handle, email)
    setBusy(false)
    if (res.ok) setDone(true)
    else setError(res.error ?? "Не вдалося")
  }

  if (done) {
    return (
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="rounded-2xl border bg-card p-6 text-center">
        <span className="mx-auto grid size-12 place-items-center rounded-full bg-close text-black">
          <Check className="size-5" />
        </span>
        <h3 className="mt-4 text-lg font-semibold tracking-tight">@{handle.toLowerCase()} заброньовано</h3>
        <p className="mt-1.5 text-sm text-muted-foreground">Напишемо на {email}, щойно відкриємо двері. Код від друга теж підійде — і швидше.</p>
        <Button asChild className="mt-5 rounded-full">
          <Link href="/onboarding">
            У мене вже є код <ArrowRight />
          </Link>
        </Button>
      </motion.div>
    )
  }

  return (
    <form id="waitlist" onSubmit={submit} className="rounded-2xl border bg-card p-6">
      <SectionLabel>Забронюйте нік</SectionLabel>
      <h2 className="mt-2 text-2xl font-semibold tracking-[-0.03em]">Поки за запрошеннями. Нік — уже ваш.</h2>
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <div className="relative">
          <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground">@</span>
          <Input
            required
            value={handle}
            maxLength={24}
            onChange={(e) => setHandle(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))}
            placeholder="ваш_нік"
            aria-label="Нік"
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
          placeholder="пошта"
          aria-label="Пошта"
          className="h-11"
        />
      </div>
      <p className={cn("mt-2 h-4 text-xs", state === "taken" || state === "bad" ? "text-destructive" : "text-muted-foreground")}>
        {state === "free" && "вільно"}
        {state === "taken" && "цей нік уже зайнятий"}
        {state === "bad" && "3–24 символи: латиниця, цифри, _"}
      </p>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <Button type="submit" size="lg" disabled={busy || state !== "free"} className="public-glass-button mt-2 w-full rounded-full sm:w-auto">
        Забронювати {busy ? <Loader2 className="animate-spin" /> : <ArrowRight />}
      </Button>
    </form>
  )
}

function WelcomeFeatures() {
  const account = usePublicAccount()
  const features = [
    { icon: ArrowRightFromLine, title: "Ваші дописи з X — із вами", text: "Перенесіть до 25 текстових дописів із власного архіву X. Перегляньте дописи перед імпортом — пароль від X не потрібен.", href: "/settings/privacy#x-import", action: "Перенести дописи" },
    { icon: Music2, title: "Spotify у вашому профілі", text: "Покажіть, що зараз слухаєте. Підключіть Spotify до Last.fm і додайте свій нік Last.fm у налаштуваннях Lumyn.", href: "/settings#style", action: "Налаштувати музику" },
    { icon: CalendarClock, title: "Публікуйте, коли зручно", text: "Збережіть думку в чернетках, поверніться до неї пізніше або заплануйте час публікації.", href: "/projects/drafts", action: "Відкрити чернетки" },
    { icon: QrCode, title: "Вхід через телефон", text: "Скануйте QR-код і підтверджуйте вхід з акаунта на телефоні. Новий пристрій з’явиться у вашому списку сесій.", href: "/settings/devices", action: "Переглянути пристрої" },
  ]
  return <section data-surface-reveal className="welcome-features" aria-labelledby="welcome-features-title">
    <div className="welcome-feature-heading"><SectionLabel>Уже в Lumyn</SectionLabel><h2 id="welcome-features-title">Дописи, музика й трохи більше</h2></div>
    <div className="welcome-feature-grid">{features.map(feature => <article key={feature.href} className="welcome-feature">
      <feature.icon aria-hidden/><h3>{feature.title}</h3><p>{feature.text}</p>
      <Link href={account.status === "signed-in" ? feature.href : `/login?next=${encodeURIComponent(feature.href)}`}>{feature.action}<ArrowRight aria-hidden/></Link>
    </article>)}</div>
  </section>
}

export function LandingView() {
  return <PublicAccountProvider><LandingContent /></PublicAccountProvider>
}

export function LandingContent() {
  const content = useRef<HTMLDivElement>(null)
  useSurfaceMotion(content, "welcome")
  const account = usePublicAccount()

  return (
    <div ref={content} className="welcome-page relative isolate min-h-dvh">
        <div aria-hidden className="welcome-atmosphere" />
        <PublicHeader reservationHref="#waitlist"/>

      <section className="welcome-hero" aria-labelledby="welcome-title">
        <div className="welcome-intro">
          <p className="welcome-availability">
            За запрошеннями · з 16 років
          </p>
          <h1 id="welcome-title">
            Соцмережа,
            <br />
            яка не кричить
          </h1>
          <p className="welcome-description">
            Замість лайків — світло вдячності. Діліться роботою, ставте запитання й повертайтеся до своїх справ. Стрічку налаштовуєте ви.
          </p>
          <div className="welcome-actions">
            {account.status === "signed-in" && <Button asChild size="lg" className="group/enter rounded-full px-6"><Link href="/">Повернутися в програму <ArrowRight className="transition-transform group-hover/enter:translate-x-1 motion-reduce:transition-none" /></Link></Button>}
            {account.status === "guest" && <>
            <Button size="lg" className="public-glass-button rounded-full px-6" asChild>
              <a href="#waitlist">
                Забронювати нік <ArrowRight />
              </a>
            </Button>
            <Button size="lg" variant="secondary" className="welcome-secondary rounded-full px-6" asChild>
              <Link href="/onboarding">Увійти з кодом</Link>
            </Button>
            </>}
          </div>
        </div>
        <HeroPreview />
      </section>

      <section data-surface-reveal className="welcome-principles" aria-label="Що важливо у Lumyn">
        {[
          { n: "01", title: "Світло замість лайків", body: "Подяка автору без вимоги набрати популярність. Звичайні дописи залишаються, незалежно від кількості реакцій." },
          { n: "02", title: "Стрічка з кермом", body: "Два повзунки: друзі чи нове, текст чи медіа. Кожна картка пояснює, чому ви її бачите." },
          { n: "03", title: "Без темних патернів", body: "Жодних стріків, «вас давно не було» і фейкових сповіщень. Тиша — теж дизайн." },
        ].map(f => (
          <div
            key={f.n}
            className="welcome-principle"
          >
            <h2>{f.title}</h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{f.body}</p>
          </div>
        ))}
      </section>

      <section data-surface-reveal className="welcome-detail">
        <div>
          <SectionLabel>Світло</SectionLabel>
          <h2 className="mt-2 text-3xl font-semibold tracking-[-0.03em]">Допис, який дихає</h2>
          <p className="mt-3 text-muted-foreground">
            Ваші проєкти, запитання й нотатки зберігаються постійно. Для короткої думки можна окремо обрати Glow: тимчасовий допис на 24 години, життя якого продовжує світло. Вибір формату — за вами.
          </p>
        </div>
        <GlowDemo />
      </section>

      <section data-surface-reveal className="welcome-detail">
        <div className="lg:order-2">
          <SectionLabel>Тюнер</SectionLabel>
          <h2 className="mt-2 text-3xl font-semibold tracking-[-0.03em]">Ви вирішуєте, що бачити</h2>
          <p className="mt-3 text-muted-foreground">
            У «Для тебе» можна змінити баланс знайомих і нових авторів. За замовчуванням є стрічка «Підписки» з дописами тих, кого ви читаєте, та проєктів, за якими стежите, у хронологічному порядку. Наступні дописи завантажуються за вашим натисканням.
          </p>
        </div>
        <TunerDemo />
      </section>

      <WelcomeFeatures/>

      <section data-surface-reveal className="welcome-join">
        {account.status === "guest" && <Waitlist />}
        <p className="mt-4 text-center text-xs text-muted-foreground">
          Lumyn не продає дані й не надсилає «ви пропустили 12 дописів».{" "}
          <Link href="/demo" className="underline-offset-4 hover:underline">Подивитися демо</Link>
        </p>
      </section>

      <footer className="flex flex-wrap items-center justify-between gap-4 border-t px-5 py-5 text-xs text-muted-foreground sm:px-8">
  <Logo withWordmark={false} />
  <div className="flex flex-wrap gap-4">
    <Link href="/about" className="hover:text-foreground">Про нас</Link>
    <Link href="/download" className="hover:text-foreground">Завантажити додаток</Link>
    <Link href="/contact" className="hover:text-foreground">Контакти</Link>
    <Link href="/terms" className="hover:text-foreground">Умови</Link>
    <Link href="/privacy" className="hover:text-foreground">Конфіденційність</Link>
    <Link href="/guidelines" className="hover:text-foreground">Правила спільноти</Link>
    </div>
  <span>OZHKHVSKI</span>
</footer>
    </div>
  )
}

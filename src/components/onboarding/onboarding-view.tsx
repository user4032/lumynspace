"use client"

import "./onboarding.css"

import { useEffect, useRef, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { AnimatePresence, motion, useReducedMotion } from "framer-motion"
import { ArrowLeft, ArrowRight, Check, Loader2, Lock, Ticket, Users2, X, MessageCircle, Bookmark, ShieldCheck } from "lucide-react"
import { toast } from "sonner"
import { Logo, LogoMark } from "@/components/logo"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { UserAvatar } from "@/components/user-avatar"
import { VerifiedBadge } from "@/components/verified-badge"
import { ACCENTS, accentVars } from "@/lib/accent"
import { checkHandle, checkInviteCode, completeOnboarding, getOnboardingStatus } from "@/lib/actions/viewer"
import { getSuggestedPeople, toggleFollow, type SuggestedUser } from "@/lib/actions/social"
import {
  INVITE_CODE_RE,
  INVITE_INVALID_MESSAGE,
  canAdvanceInvite,
  inviteStepError,
  normalizeInviteCode,
  type InviteCheck,
} from "@/lib/onboarding"
import { isMinor, useMe, viewerActions } from "@/lib/viewer-store"
import { DEMO_INVITE_CODES, currentUser, users as mockUsers } from "@/lib/mock-data"
import { isMockMode } from "@/lib/env"
import { cn } from "@/lib/utils"
import { useCalendarYear } from "@/hooks/useCalendarYear"
import { validBirthYear } from "@/lib/birth-year"

const STEPS = ["Ваш нік", "Приватність", "Запрошення", "Ваш стиль", "Перша стрічка"]
const HANDLE_RE = /^[a-z0-9_]{3,24}$/

type HandleState = "idle" | "checking" | "free" | "taken" | "bad"

const HEADINGS = ["Ваша адреса в Lumyn", "Простір, у якому безпечно", "Запрошення у своє коло", "Трохи вашого характеру", "З кого почнеться стрічка?"]
const DESCRIPTIONS = ["Оберіть нік, за яким вас знайдуть друзі. Він стане посиланням на ваш профіль.", "Вкажіть рік народження. Він потрібен для налаштувань приватності й не з’явиться в профілі.", "Введіть код, яким поділився друг. Так ви одразу знайдете одне одного.", "Оберіть акцент. Подивіться, як він змінює ваш профіль — і залиште той, що відчувається вашим.", "Читайте тих, хто вам цікавий. Цей крок можна пропустити й повернутися до нього пізніше."]
const PREVIEW_HINTS = ["Одна адреса для ваших думок, музики й людей.", "Рік народження залишиться приватним.", "Код використовується один раз і з’єднує вас із другом.", "Ваш акцент буде у профілі та підсвітці дописів.", "Ви самі обираєте, чиї дописи бачити в підписках."]

export function OnboardingView() {
  const currentYear = useCalendarYear()
  const router = useRouter()
  const reduce = useReducedMotion()
  const [step, setStep] = useState(0)
  const [dir, setDir] = useState(1)
  const [handle, setHandle] = useState("")
  const [handleState, setHandleState] = useState<HandleState>("idle")
  const [year, setYear] = useState("")
  const [code, setCode] = useState("")
  const [inviteVerification, setInviteVerification] = useState<{ code: string; valid: boolean; error?: string } | null>(null)
  const [accent, setAccent] = useState(ACCENTS[0].value)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const [, startInviteCheck] = useTransition()
  const checkId = useRef(0)
  const me = useMe()
  const [inviteRequired, setInviteRequired] = useState(true)
  const [needsMigration, setNeedsMigration] = useState(false)
  const [suggested, setSuggested] = useState<SuggestedUser[] | null>(null)
  const [chosenPeople, setChosenPeople] = useState<Set<string>>(new Set())
  const followedCount = chosenPeople.size
  const suggestedRequest = useRef<Promise<SuggestedUser[]> | null>(null)
  const heading = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    if (isMockMode) return
    let cancelled = false
    void getOnboardingStatus().then((res) => {
      if (cancelled || !res.ok || !res.data) return
      if (res.data.onboarded) {
        router.replace(res.data.username ? `/${res.data.username}` : "/")
        return
      }
      setInviteRequired(res.data.inviteRequired)
      setNeedsMigration(res.data.needsMigration)
      const suggested = res.data.username
      setHandle((h) => h || suggested)
    })
    return () => {
      cancelled = true
    }
  }, [router])

  const yearNum = Number(year)
  const yearValid = currentYear !== null && year.length === 4 && validBirthYear(yearNum, currentYear)
  const minor = yearValid && isMinor(yearNum, currentYear)
  const tooYoung = currentYear !== null && year.length === 4 && yearNum > currentYear - 16

  useEffect(() => {
    const h = handle.trim().toLowerCase()
    const id = ++checkId.current
    if (!h || !HANDLE_RE.test(h)) {
      const t = setTimeout(() => id === checkId.current && setHandleState(h ? "bad" : "idle"), 0)
      return () => clearTimeout(t)
    }
    const t0 = setTimeout(() => id === checkId.current && setHandleState("checking"), 0)
    const t = setTimeout(async () => {
      const res = await checkHandle(h)
      if (id !== checkId.current) return
      setHandleState(res.ok && res.data?.available ? "free" : "taken")
    }, 350)
    return () => {
      clearTimeout(t0)
      clearTimeout(t)
    }
  }, [handle])

  const normalizedCode = normalizeInviteCode(code)

  useEffect(() => {
    if (!normalizedCode || !INVITE_CODE_RE.test(normalizedCode) || isMockMode) return
    let cancelled = false
    const timer = setTimeout(() => {
      startInviteCheck(async () => {
        const res = await checkInviteCode(normalizedCode)
        if (cancelled) return
        setInviteVerification({
          code: normalizedCode,
          valid: Boolean(res.ok && res.data?.valid),
          error: res.ok ? undefined : res.error,
        })
      })
    }, 300)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [normalizedCode, startInviteCheck])

  const go = (next: number) => {
    setError(null)
    setDir(next > step ? 1 : -1)
    setStep(next)
  }

  useEffect(() => {
    if (step !== 4) return
    let cancelled = false
    const load = async () => {
      let list: SuggestedUser[] = []
      if (isMockMode) {
        list = mockUsers
          .filter((u) => u.id !== currentUser.id)
          .slice(0, 6)
          .map((u) => ({ id: u.id, username: u.username, name: u.name, bio: u.bio, avatarUrl: u.avatarUrl ?? null, accentColor: u.accentColor ?? "#7c5cff", isPrivate: u.isPrivate ?? false, verified: u.verified ?? false }))
      } else {
        const res = await getSuggestedPeople(8)
        if (res.ok && res.data) list = res.data
      }
      return list
    }
    if (!suggestedRequest.current) suggestedRequest.current = load()
    void suggestedRequest.current.then(list => { if (!cancelled) setSuggested(list) })
    return () => {
      cancelled = true
    }
  }, [step])

  const codeCheck: InviteCheck =
    !normalizedCode || !INVITE_CODE_RE.test(normalizedCode)
      ? { code: normalizedCode, status: "idle" }
      : isMockMode
        ? { code: normalizedCode, status: DEMO_INVITE_CODES.includes(normalizedCode) ? "valid" : "invalid", error: DEMO_INVITE_CODES.includes(normalizedCode) ? undefined : INVITE_INVALID_MESSAGE }
        : inviteVerification?.code === normalizedCode
          ? {
              code: normalizedCode,
              status: inviteVerification.valid ? "valid" : "invalid",
              error: inviteVerification.error ?? (inviteVerification.valid ? undefined : INVITE_INVALID_MESSAGE),
            }
          : { code: normalizedCode, status: "checking" }
  const inviteGate = { code, inviteRequired, check: codeCheck }
  const codeError = step === 2 ? inviteStepError(inviteGate) : null
  const canNext = [handleState === "free", yearValid, canAdvanceInvite(inviteGate), true, true][step]

  const finish = () => {
    if (pending) return
    setError(null)
    startTransition(async () => {
      try {
        const res = await completeOnboarding({ username: handle, birthYear: yearNum, inviteCode: code, accentColor: accent })
        if (!res.ok) {
          if (res.field === "inviteCode") go(2)
          else if (res.field === "username") go(0)
          else if (res.field === "birthYear") go(1)
          setError(res.error ?? "Не вдалося створити профіль. Спробуйте ще раз")
          return
        }
        const username = handle.trim().toLowerCase()
        viewerActions.completeOnboarding({ username, accentColor: accent, birthYear: yearNum })
        router.replace("/")
        router.refresh()
      } catch {
        setError("Не вдалося з’єднатися із сайтом. Перевірте зв’язок і спробуйте ще раз")
      }
    })
  }

  const previewUser = { ...(isMockMode ? currentUser : me), name: handle || "Ваше ім’я", username: handle || "ваш_нік", accentColor: accent }

  return (
    <div className="onboarding-page" style={accentVars(accent)}>
      <header className="onboarding-header">
        <Link href="/welcome" aria-label="Lumyn — початкова сторінка"><Logo /></Link>
        <span className="hidden text-sm text-muted-foreground sm:block">Ваш простір починається тут</span>
        <Link href="/welcome" className="grid size-10 place-items-center rounded-full border text-muted-foreground transition-colors hover:bg-muted hover:text-foreground" aria-label="Завершити налаштування пізніше"><X className="size-4" /></Link>
      </header>

      <div className="onboarding-progress" role="progressbar" aria-label="Налаштування профілю" aria-valuemin={1} aria-valuemax={5} aria-valuenow={step + 1} aria-valuetext={`Крок ${step + 1} із 5: ${STEPS[step]}`}>
        {STEPS.map((label, index) => <span key={label} className="overflow-hidden rounded-full bg-muted"><span className="block size-full origin-left bg-foreground transition-transform duration-200 motion-reduce:transition-none" style={{ transform: `scaleX(${index <= step ? 1 : 0})` }} /></span>)}
      </div>

      <div className="onboarding-workspace">
        <nav aria-label="Кроки налаштування" className="onboarding-steps">
          <p className="mb-8 text-sm text-muted-foreground">Знайомство з Lumyn</p>
          <ol className="space-y-2">
            {STEPS.map((label, index) => <li key={label}>
              <button type="button" onClick={() => go(index)} disabled={index >= step || pending} aria-current={index === step ? "step" : undefined} className={cn("onboarding-step", index === step && "onboarding-step-current", index < step && "onboarding-step-done")}>
                <span className="onboarding-step-mark">{index < step ? <Check className="size-3.5" /> : index === step ? <LogoMark className="size-4" /> : index + 1}</span>
                {label}
              </button>
            </li>)}
          </ol>
          <p className="mt-10 max-w-40 text-xs leading-5 text-muted-foreground">Кілька рішень — і можна знайомитися зі своїми людьми.</p>
        </nav>

        <main className="onboarding-main">
          <form onSubmit={event => { event.preventDefault(); if (pending) return; if (step < 4 && canNext) go(step + 1); else if (step === 4) finish() }} aria-busy={pending}>
            <p className="mb-5 text-sm text-muted-foreground">Крок {step + 1} із 5 <span className="mx-2 text-border">/</span> {STEPS[step]}</p>
            <div className="onboarding-stage">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div key={step} initial={{ opacity: 0, x: reduce ? 0 : dir * 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: reduce ? 0 : dir * -12 }} transition={{ duration: reduce ? 0 : 0.18, ease: [0.22, 1, 0.36, 1] }} onAnimationComplete={() => heading.current?.focus({ preventScroll: true })}>
                  <h1 ref={heading} tabIndex={-1} className="onboarding-heading outline-none">{HEADINGS[step]}</h1>
                  <p className="mt-4 max-w-md text-[15px] leading-6 text-muted-foreground">{DESCRIPTIONS[step]}</p>

                  {step === 0 && <div className="mt-8">
                    <Label htmlFor="handle" className="mb-3">Ваш нік</Label>
                    <div className="onboarding-handle-field">
                      <span aria-hidden className="shrink-0 text-sm text-muted-foreground">lumyn.space/</span>
                      <input id="handle" autoCapitalize="off" autoCorrect="off" autoComplete="username" spellCheck={false} value={handle} maxLength={24} onChange={event => setHandle(event.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))} placeholder="your_name" aria-describedby="handle-hint handle-status" aria-invalid={handleState === "taken" || handleState === "bad"} className="min-w-0 flex-1 bg-transparent py-4 text-base outline-none placeholder:text-muted-foreground/60" />
                      {handleState === "checking" && <Loader2 className="size-4 shrink-0 animate-spin text-muted-foreground" />}
                      {handleState === "free" && <Check className="size-4 shrink-0 text-close" />}
                      {(handleState === "taken" || handleState === "bad") && <X className="size-4 shrink-0 text-destructive" />}
                    </div>
                    <p id="handle-status" role="status" className={cn("mt-3 min-h-5 text-xs", handleState === "taken" || handleState === "bad" ? "text-destructive" : "text-foreground")}>
                      {handleState === "free" ? "Вільний. Можна забирати." : handleState === "taken" ? "Цей нік уже зайнятий. Спробуйте інший." : handleState === "bad" ? "Потрібно щонайменше 3 символи." : handleState === "checking" ? "Перевіряємо нік…" : "Латинські літери, цифри та підкреслення. 3–24 символи."}
                    </p>
                    <p id="handle-hint" className="mt-6 flex items-start gap-2 text-xs leading-5 text-muted-foreground"><Lock className="mt-0.5 size-3.5 shrink-0" />Нік залишається з вами. Після створення акаунта змінити його не вийде.</p>
                  </div>}

                  {step === 1 && <div className="mt-8">
                    <Label htmlFor="year" className="mb-3">Рік народження</Label>
                    <Input id="year" inputMode="numeric" autoComplete="bday-year" value={year} maxLength={4} onChange={event => setYear(event.target.value.replace(/\D/g, "").slice(0, 4))} placeholder="Наприклад, 2000" aria-describedby="year-hint" aria-invalid={tooYoung} className="h-14 rounded-xl px-4 text-base" />
                    <div id="year-hint" role="status" className={cn("mt-5 flex gap-3 rounded-xl border p-4", tooYoung ? "border-destructive/40 text-destructive" : "bg-subtle text-muted-foreground")}>
                      <ShieldCheck className="mt-0.5 size-5 shrink-0" />
                      <p className="text-sm leading-6">{tooYoung ? "Lumyn доступний з 16 років. Поки що створити акаунт не вийде." : minor ? "До 18 років профіль буде приватним, а повідомлення — лише від читачів." : "Lumyn доступний з 16 років. Рік народження бачите лише ви."}</p>
                    </div>
                  </div>}

                  {step === 2 && <div className="mt-8">
                    <Label htmlFor="code" className="mb-3">Код запрошення</Label>
                    <div className="relative">
                      <Ticket className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground" />
                      <Input id="code" autoCapitalize="characters" autoCorrect="off" spellCheck={false} value={code} maxLength={9} aria-invalid={Boolean(codeError)} aria-describedby="onboarding-error" onChange={event => { setError(null); setCode(normalizeInviteCode(event.target.value)) }} placeholder="XXXX-XXXX" className="h-14 rounded-xl pr-12 pl-12 font-mono text-base tracking-wider" />
                      {codeCheck.status === "checking" && <Loader2 className="absolute top-1/2 right-4 size-4 -translate-y-1/2 animate-spin text-muted-foreground" />}
                      {codeCheck.status === "valid" && <Check className="absolute top-1/2 right-4 size-4 -translate-y-1/2 text-close" />}
                    </div>
                    <p className="mt-4 text-sm leading-6 text-muted-foreground">{!inviteRequired ? "Для вашого акаунта код не потрібен. Можна продовжити без нього." : <>Немає запрошення? <Link href="/welcome#waitlist" className="text-foreground underline underline-offset-4">Забронюйте нік</Link> — повідомимо, коли можна буде приєднатися.</>}</p>
                    {isMockMode && <p className="mt-4 rounded-lg bg-subtle px-3 py-2 text-xs text-muted-foreground">Для демо: <span className="font-mono text-foreground">LUMN-2026</span></p>}
                    {needsMigration && <p className="mt-3 text-xs text-muted-foreground">Перевірка запрошень зараз недоступна. Спробуйте пізніше.</p>}
                  </div>}

                  {step === 3 && <div className="mt-8">
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-2" role="group" aria-label="Акцент профілю">
                      {ACCENTS.map(color => <button key={color.value} type="button" aria-pressed={accent === color.value} onClick={() => setAccent(color.value)} className={cn("onboarding-accent", accent === color.value && "onboarding-accent-selected")}>
                        <span className="size-6 shrink-0 rounded-full" style={{ background: color.value }} />
                        <span className="flex-1 text-left text-sm">{color.name}</span>
                        {accent === color.value && <Check className="size-4" />}
                      </button>)}
                    </div>
                    <p className="mt-5 text-xs leading-5 text-muted-foreground">Колір можна змінити будь-коли в налаштуваннях профілю.</p>
                  </div>}

                  {step === 4 && <div className="mt-6">
                    {suggested === null ? <p role="status" className="flex min-h-40 items-center justify-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" />Шукаємо авторів…</p> : suggested.length === 0 ? <div className="flex gap-3 rounded-xl border bg-subtle p-4"><Users2 className="mt-1 size-5 shrink-0 text-muted-foreground" /><p className="text-sm leading-6 text-muted-foreground">Авторів поки немає. Знайти людей і спільноти можна буде в «Огляді».</p></div> : <div className="onboarding-people">
                      {suggested.map(user => <SuggestRow key={user.id} user={user} chosen={chosenPeople.has(user.id)} onFollow={on => setChosenPeople(current => { const next = new Set(current); if (on) next.add(user.id); else next.delete(user.id); return next })} />)}
                    </div>}
                    <p role="status" className="mt-4 text-xs text-muted-foreground">{followedCount ? `Обрано: ${followedCount}. Їхні дописи з’являться у «Підписках».` : "Підписуватися зараз необов’язково."}</p>
                  </div>}
                </motion.div>
              </AnimatePresence>
            </div>

            <p id="onboarding-error" className="mt-4 min-h-5 text-sm text-destructive" role="alert">{error ?? codeError}</p>
            <div className="onboarding-actions">
              {step > 0 ? <Button type="button" variant="ghost" disabled={pending} onClick={() => go(step - 1)} className="h-12 rounded-xl px-3"><ArrowLeft />Назад</Button> : <span className="text-xs text-muted-foreground">Почнемо з вашого профілю</span>}
              <Button type="submit" disabled={pending || (step < 4 && !canNext)} className="h-12 rounded-xl px-6">
                {pending ? <><Loader2 className="animate-spin" />Створюємо профіль…</> : <>{step === 4 ? "Відкрити Lumyn" : "Продовжити"}<ArrowRight /></>}
              </Button>
            </div>
          </form>
        </main>

        <aside className="onboarding-preview" aria-label="Попередній перегляд вашого профілю">
          <div className="onboarding-preview-heading"><LogoMark className="size-4" /><span>Ваш Lumyn</span><span className="ml-auto text-xs text-muted-foreground">Прев’ю</span></div>
          <div className="onboarding-profile">
            <div className="onboarding-profile-cover"><LogoMark className="size-8" /></div>
            <div className="onboarding-profile-body">
              <UserAvatar user={previewUser} size="xl" className="onboarding-profile-avatar ring-4 ring-card" />
              <div className="onboarding-profile-identity"><p className="flex items-center gap-2 truncate text-base font-semibold">{previewUser.name}{minor && <Lock className="size-3.5 shrink-0 text-muted-foreground" />}</p><p className="mt-1 truncate text-xs text-muted-foreground">@{previewUser.username}</p></div>
              <div className="onboarding-profile-address"><span className="text-muted-foreground">lumyn.space/</span>{handle || "ваш_нік"}</div>
              <div className="onboarding-profile-tabs"><span>Дописи</span><span>Медіа</span><span>Про себе</span></div>
              <div className="onboarding-profile-empty"><LogoMark className="size-7" /><p>Місце для ваших думок</p><span>Тут з’явиться ваш перший допис</span></div>
            </div>
          </div>
          <p className="onboarding-preview-caption">{PREVIEW_HINTS[step]}</p>
          <div className="onboarding-preview-features"><span><MessageCircle className="size-4" />Люди й розмови</span><span><Bookmark className="size-4" />Те, що хочеться зберегти</span></div>
        </aside>
      </div>
      <footer className="onboarding-footer"><span>Знайдіть своє коло.</span><Link href="/welcome">Про Lumyn</Link></footer>
    </div>
  )
}

function SuggestRow({ user, chosen, onFollow }: { user: SuggestedUser; chosen: boolean; onFollow: (on: boolean) => void }) {
  const [pending, startTransition] = useTransition()
  const toggle = () => {
    const next = !chosen
    onFollow(next)
    startTransition(async () => {
      try {
        const res = await toggleFollow(user.id, next)
        if (!res.ok) { onFollow(!next); toast.error(res.error) }
      } catch { onFollow(!next); toast.error("Не вдалося змінити підписку. Спробуйте ще раз") }
    })
  }
  return <div className="onboarding-person">
    <UserAvatar user={{ username: user.username, name: user.name, avatarUrl: user.avatarUrl }} size="lg" />
    <div className="min-w-0 flex-1"><p className="flex items-center gap-1 text-sm font-medium"><span className="truncate">{user.name}</span>{user.verified && <VerifiedBadge className="size-3.5" />}</p><p className="mt-1 truncate text-xs text-muted-foreground">{user.bio || `@${user.username}`}</p></div>
    <Button type="button" size="sm" variant={chosen ? "secondary" : "outline"} aria-pressed={chosen} disabled={pending} onClick={toggle} className="min-w-24 rounded-lg">{pending ? <Loader2 className="animate-spin" /> : chosen ? <><Check />Читаю</> : "Читати"}</Button>
  </div>
}

"use client"

import { useState } from "react"
import { useSearchParams } from "next/navigation"
import Link from "next/link"
import { AnimatePresence, motion } from "framer-motion"
import { ArrowRight, Info } from "lucide-react"
import { QrLogin } from "@/components/auth/qr-login"
import { Logo } from "@/components/logo"
import { EmailAuthForm } from "@/components/auth/email-form"
import { OAuthButtons, startOAuthSignIn } from "@/components/oauth-buttons"
import { RecentAccount, useRecentLogin } from "@/components/auth/recent-account"
import { safeReturnPath } from "@/lib/auth-assurance"
import { toast } from "sonner"
import { isSupabaseConfigured } from "@/lib/env"
import { useT } from "@/lib/i18n/context"

type Mode = "login" | "signup"

const EASE = [0.22, 1, 0.36, 1] as const
const SWAP = {
  enter: { opacity: 0 },
  center: { opacity: 1 },
  exit: { opacity: 0 },
}

export function LoginCard() {
  const t = useT()
  const params=useSearchParams()
  const [state, setState] = useState<{ mode: Mode; direction: number }>({ mode: params.get("mode") === "signup" ? "signup" : "login", direction: 0 })
  const { mode, direction } = state
  const recent=useRecentLogin()
  const [emailSeed,setEmailSeed]=useState("")
  const next=safeReturnPath(params.get("next"))

  const switchMode = (nextMode: Mode) => {
    if (nextMode === mode) return
    setState({ mode: nextMode, direction: nextMode === "signup" ? 1 : -1 })
    const url = new URL(window.location.href)
    if (nextMode === "signup") url.searchParams.set("mode", "signup")
    else url.searchParams.delete("mode")
    window.history.replaceState(null, "", url)
  }

  return (
    <div className="grid w-full max-w-[840px] grid-cols-[minmax(0,380px)] items-start justify-center gap-8 lg:grid-cols-[minmax(0,380px)_300px] lg:gap-16">
    <div data-login-card data-auth-mode={mode} className="w-full max-w-[380px] shrink-0">
      {mode === "login" && <RecentAccount recent={recent} next={next} onForget={()=>setEmailSeed("")} onUse={last=>{
        switchMode("login")
        if(last.method==="google"||last.method==="github")void startOAuthSignIn(last.method).catch(()=>toast.error(t("login.oauthFailed")))
        else if(last.method==="qr")document.querySelector('[aria-label="Вхід за QR-кодом"]')?.scrollIntoView({block:"center"})
        else{setEmailSeed(last.email);setTimeout(()=>document.getElementById(last.email?"password":"email")?.focus(),0)}
      }}/>}
      <AnimatePresence mode="wait" initial={false} custom={direction}>
        <motion.div
          key={mode}
          custom={direction}
          variants={SWAP}
          initial="enter"
          animate="center"
          exit="exit"
          transition={{ duration: 0.12, ease: EASE }}
        >
          <div>
            <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.045em] text-foreground sm:text-[32px]">
              {t(mode === "login" ? "login.title" : "login.signupTitle")}
            </h1>
            <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">
              {t(mode === "login" ? "login.firstTime" : "login.haveAccount")}{" "}
              <button
                type="button"
                onClick={() => switchMode(mode === "login" ? "signup" : "login")}
                className="font-medium text-foreground underline-offset-4 transition-colors hover:underline focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"
              >
                {t(mode === "login" ? "login.signupAction" : "login.loginAction")}
              </button>
              .
            </p>
          </div>


          <div className="mt-7">
            <OAuthButtons lastMethod={recent?.method}/>
          </div>

          <div className="my-6 flex items-center gap-3" aria-hidden>
            <span className="h-px flex-1 bg-border" />
            <span className="text-[11px] tracking-[0.14em] text-muted-foreground/80 uppercase">{t("login.or")}</span>
            <span className="h-px flex-1 bg-border" />
          </div>

          <EmailAuthForm key={`${mode}:${emailSeed}`} mode={mode} initialEmail={emailSeed} lastUsed={recent?.method==="email"}/>
          {mode === "signup" && <p className="mt-5 rounded-xl border bg-card px-3.5 py-3 text-xs leading-relaxed text-muted-foreground lg:hidden">{t("login.signupInvite")}</p>}
        </motion.div>
      </AnimatePresence>

      {!isSupabaseConfigured && (
        <div className="mt-6 rounded-xl border border-border bg-card p-3.5 text-sm">
          <p className="flex items-center gap-2 font-medium text-foreground">
            <Info className="size-4 text-muted-foreground" /> {t("login.disabledTitle")}
          </p>
          <p className="mt-1.5 leading-relaxed text-muted-foreground">{t("login.disabledBody")}</p>
          <Link href="/" className="mt-3 inline-flex items-center gap-1 font-medium text-foreground hover:underline">
            {t("login.openDemo")} <ArrowRight className="size-3.5" />
          </Link>
        </div>
      )}

      <p className="mt-8 text-center text-[11px] leading-relaxed text-balance text-muted-foreground/80">
        {t("login.termsPrefix")}{" "}
        <Link href="/terms" className="text-muted-foreground underline underline-offset-2 hover:text-foreground">
          {t("login.terms")}
        </Link>{" "}
        {t("login.and")}{" "}
        <Link href="/privacy" className="text-muted-foreground underline underline-offset-2 hover:text-foreground">
          {t("login.privacy")}
        </Link>
        .
      </p>
    </div>
    {mode === "login" ? <QrLogin /> : <aside className="hidden w-[300px] shrink-0 border-l pl-10 lg:block" aria-label={t("login.signupNext")}>
      <Logo />
      <h2 className="mt-8 text-2xl font-medium tracking-tight">{t("login.signupNext")}</h2>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{t("login.signupIntro")}</p>
      <ol className="mt-6 grid gap-6">
        {(["login.signupEmailStep", "login.signupProfileStep", "login.signupCircleStep"] as const).map((key, index) => <li key={key} className="flex items-start gap-3 text-sm leading-relaxed">
          <span className="grid size-7 shrink-0 place-items-center rounded-full border text-xs tabular-nums text-muted-foreground" aria-hidden>{index + 1}</span>
          <span className="pt-0.5">{t(key)}</span>
        </li>)}
      </ol>
      <p className="mt-6 text-xs leading-relaxed text-muted-foreground">{t("login.signupInvite")}</p>
    </aside>}
    </div>
  )
}

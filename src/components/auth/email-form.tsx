"use client"

import { useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { assuranceDecision, safeReturnPath } from "@/lib/auth-assurance"
import { AnimatePresence, motion } from "framer-motion"
import { ArrowLeft, Loader2, MailCheck } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { FieldTooltip } from "@/components/auth/field-tooltip"
import { getSupabaseBrowserClient } from "@/lib/supabase/client"
import { useT } from "@/lib/i18n/context"
import type { MessageKey } from "@/lib/i18n/messages"

/** Людські повідомлення замість технічних відповідей Supabase */
const ERRORS: [RegExp, MessageKey][] = [
  [/invalid login credentials/i, "login.error.invalid"],
  [/user already registered/i, "login.error.registered"],
  [/email not confirmed/i, "login.error.unconfirmed"],
  [/password should be at least 6 characters/i, "login.error.password"],
  [/unable to validate email/i, "login.error.email"],
  [/(rate limit|too many)/i, "login.error.rate"],
]

const humanError = (message: string): MessageKey =>
  ERRORS.find(([re]) => re.test(message))?.[1] ?? "login.error.generic"

const EASE = [0.22, 1, 0.36, 1] as const
const FIELD =
  "h-10 rounded-lg border-border bg-subtle text-sm text-foreground placeholder:text-muted-foreground/60 transition-colors focus-visible:border-ring/40 focus-visible:ring-ring/10 aria-invalid:border-[#ff7a70]/60 aria-invalid:bg-[#ff7a70]/[0.2] aria-invalid:ring-[#ff7a70]/15"
const PANEL = "rounded-xl border border-border bg-card"
const PRIMARY = "h-10 w-full rounded-lg bg-foreground text-background hover:bg-foreground/90"

type FieldErrors = { email?: MessageKey; password?: MessageKey }

/**
 * Вхід і реєстрація поштою+паролем.
 * ?next=… — куди повернутись після входу (проксі додає для пости за посиланням тощо).
 * Режим «вхід / реєстрація» контролює батьківський перемикач, «відновлення» — внутрішній.
 */
export function EmailAuthForm({ mode: tab = "login" }: { mode?: "login" | "signup" }) {
  const t = useT()
  const router = useRouter()
  const params = useSearchParams()
  const [resetMode, setResetMode] = useState(false)
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [errorKey, setErrorKey] = useState<MessageKey | null>(null)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [pending, setPending] = useState(false)
  const [sent, setSent] = useState(false)
  const [sentType, setSentType] = useState<"signup" | "recovery" | null>(null)
  const [emailCode, setEmailCode] = useState("")
  // 2FA: виклик після правильного пароля
  const [mfa, setMfa] = useState<{ factorId: string; challengeId: string } | null>(null)
  const [mfaCode, setMfaCode] = useState("")

  const mode: "login" | "signup" | "reset" = resetMode ? "reset" : tab

  const next = safeReturnPath(params.get("next"))
  // невдалий OAuth-колбек приходить із ?error=auth
  const shownError = errorKey ?? (params.get("error") === "auth" ? "login.oauthFailed" : null)

  const verifyEmailCode = async (e: React.FormEvent) => {
    e.preventDefault()
    const supabase = getSupabaseBrowserClient()
    if (!supabase || !sentType) return
    setErrorKey(null)
    setPending(true)
    const { error: verifyError } = await supabase.auth.verifyOtp({
      email: email.trim().toLowerCase(),
      token: emailCode.trim(),
      type: sentType,
    })
    setPending(false)
    if (verifyError) return setErrorKey("login.codeError")
    router.refresh()
    router.push(sentType === "recovery" ? "/auth/reset" : next)
  }

  const resendEmailCode = async () => {
    const supabase = getSupabaseBrowserClient()
    if (!supabase || !sentType) return
    setErrorKey(null)
    setPending(true)
    const mail = email.trim().toLowerCase()
    const { error: resendError } = sentType === "signup"
      ? await supabase.auth.resend({ type: "signup", email: mail })
      : await supabase.auth.resetPasswordForEmail(mail)
    setPending(false)
    if (resendError) return setErrorKey(humanError(resendError.message))
    toast.success(t("login.newCodeSent"))
  }

  /** 2FA: підтвердити код виклику */
  const verifyMfa = async () => {
    const supabase = getSupabaseBrowserClient()
    if (!supabase || !mfa) return
    setPending(true)
    const { error } = await supabase.auth.mfa.verify({ factorId: mfa.factorId, challengeId: mfa.challengeId, code: mfaCode.trim() })
    setPending(false)
    if (error) return setErrorKey("login.mfaCodeError")
    router.refresh()
    router.push(next)
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const supabase = getSupabaseBrowserClient()
    if (!supabase) return setErrorKey("login.supabaseDisabled")
    const mail = email.trim().toLowerCase()

    // Валідація всіх полів одразу: підсвічуємо кожне проблемне поле
    const errors: FieldErrors = {}
    if (!mail) errors.email = "login.field.required"
    else if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail)) errors.email = "login.error.email"
    if (mode !== "reset") {
      if (!password) errors.password = "login.field.required"
      else if (password.length < 6) errors.password = "login.error.password"
    }
    if (errors.email || errors.password) {
      setErrorKey(null)
      setFieldErrors(errors)
      document.getElementById(errors.email ? "email" : "password")?.focus()
      return
    }
    setFieldErrors({})

    setErrorKey(null)
    setPending(true)

    // «Забули пароль?» — надсилаємо лист відновлення
    if (mode === "reset") {
      const { error: err } = await supabase.auth.resetPasswordForEmail(mail, {
        redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent("/auth/reset")}`,
      })
      setPending(false)
      if (err) return setErrorKey(humanError(err.message))
      setSentType("recovery")
      setSent(true)
      return
    }

    if (mode === "login") {
      const { error: err } = await supabase.auth.signInWithPassword({ email: mail, password })
      if (err) {
        setPending(false)
        return setErrorKey(humanError(err.message))
      }
      // 2FA: якщо підключено верифікований фактор — просимо код
      const { data: aal, error: aalError } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
      const assurance = assuranceDecision(aal, aalError)
      if (assurance === "error") {
        setPending(false)
        return setErrorKey("login.mfaCheckError")
      }
      if (assurance === "mfa") {
        const { data: list, error: listError } = await supabase.auth.mfa.listFactors()
        if (listError) { setPending(false); return setErrorKey("login.mfaCheckError") }
        const factor = ((list?.totp ?? []) as { id: string; status: string }[]).find((f) => f.status === "verified")
        if (factor) {
          const { data: ch, error: chErr } = await supabase.auth.mfa.challenge({ factorId: factor.id })
          setPending(false)
          if (!chErr && ch) return setMfa({ factorId: factor.id, challengeId: ch.id })
        }
        setPending(false)
        return setErrorKey("login.mfaCheckError")
      }
      setPending(false)
      router.refresh()
      router.push(next)
      return
    }
    const { data, error: err } = await supabase.auth.signUp({
      email: mail,
      password,
      options: { emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}` },
    })
    setPending(false)
    if (err) return setErrorKey(humanError(err.message))
    // потрібне підтвердження пошти → сесії ще нема
    if (data.session) {
      toast.success(t("login.toast.created"))
      router.refresh()
      router.push("/onboarding")
    } else {
      setSentType("signup")
      setSent(true)
    }
  }

  if (sent)
    return (
      <form onSubmit={verifyEmailCode} className={`grid gap-3 p-5 ${PANEL}`}>
        <div className="text-center">
          <MailCheck className="mx-auto size-8 text-foreground" />
          <p className="mt-3 text-sm font-medium">{t("login.checkEmailTitle")}</p>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
            {t(sentType === "recovery" ? "login.codeSentRecoveryBody" : "login.codeSentBody", { email: email.trim() })}
          </p>
        </div>
        <Input
          aria-label={t("login.codeLabel")}
          autoComplete="one-time-code"
          autoFocus
          inputMode="numeric"
          maxLength={8}
          required
          value={emailCode}
          onChange={(e) => setEmailCode(e.target.value.replace(/\D/g, "").slice(0, 8))}
          placeholder="••••••"
          className={`${FIELD} h-12 text-center font-mono text-xl tracking-[0.5em]`}
        />
        {shownError && <p role="alert" className="text-center text-sm text-destructive">{t(shownError)}</p>}
        <Button type="submit" size="lg" className={PRIMARY} disabled={pending || emailCode.length < 6}>
          {pending ? <Loader2 className="animate-spin" /> : sentType === "recovery" ? t("login.continueAction") : t("login.verifyEmail")}
        </Button>
        <button
          type="button"
          onClick={() => void resendEmailCode()}
          disabled={pending}
          className="text-sm text-muted-foreground underline underline-offset-4 transition-colors hover:text-foreground disabled:opacity-50"
        >
          {t("login.resendCode")}
        </button>
      </form>
    )

  if (mfa)
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void verifyMfa()
        }}
        className="grid gap-3"
      >
        <p className={`p-3 text-sm text-muted-foreground ${PANEL}`}>{t("login.mfaPrompt")}</p>
        <Input
          autoFocus
          aria-label={t("login.codeLabel")}
          value={mfaCode}
          onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
          placeholder="••••••"
          inputMode="numeric"
          className={`${FIELD} h-11 text-center font-mono text-lg tracking-[0.4em]`}
        />
        {shownError && (
          <p role="alert" className="text-sm text-destructive">
            {t(shownError)}
          </p>
        )}
        <Button type="submit" size="lg" className={PRIMARY} disabled={mfaCode.length !== 6 || pending}>
          {pending ? <Loader2 className="animate-spin" /> : t("login.mfaConfirm")}
        </Button>
      </form>
    )

  return (
    <form onSubmit={submit} noValidate className="grid gap-3">
      <AnimatePresence initial={false} mode="wait">
        <motion.div
          key={mode}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.2, ease: EASE }}
          className="grid gap-3"
        >
          <div className="grid gap-1.5">
            <Label htmlFor="email" className="text-[13px] font-normal text-muted-foreground">{t("login.email")}</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => {
                setEmail(e.target.value)
                if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: undefined }))
              }}
              placeholder="you@example.com"
              aria-invalid={Boolean(fieldErrors.email)}
              aria-describedby={fieldErrors.email ? "email-tooltip" : undefined}
              className={FIELD}
            />
            <FieldTooltip
              id="email-tooltip"
              anchorId="email"
              message={fieldErrors.email ? t(fieldErrors.email) : undefined}
            />
          </div>
          {mode !== "reset" && (
            <div className="grid gap-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="password" className="text-[13px] font-normal text-muted-foreground">{t("login.password")}</Label>
                {mode === "login" && (
                  <button
                    type="button"
                    onClick={() => {
                      setResetMode(true)
                      setErrorKey(null)
                      setFieldErrors({})
                    }}
                    className="text-xs text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
                  >
                    {t("login.forgot")}
                  </button>
                )}
              </div>
              <Input
                id="password"
                type="password"
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                required
                minLength={6}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value)
                  if (fieldErrors.password) setFieldErrors((prev) => ({ ...prev, password: undefined }))
                }}
                placeholder={mode === "login" ? "••••••••" : t("login.passwordRepeatHint")}
                aria-invalid={Boolean(fieldErrors.password)}
                aria-describedby={fieldErrors.password ? "password-tooltip" : undefined}
                className={FIELD}
              />
              <FieldTooltip
                id="password-tooltip"
                anchorId="password"
                message={fieldErrors.password ? t(fieldErrors.password) : undefined}
              />
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      {shownError && (
        <p role="alert" className="text-sm text-destructive">
          {t(shownError)}
        </p>
      )}

      <Button type="submit" size="lg" className={PRIMARY} disabled={pending}>
        {pending
          ? <Loader2 className="animate-spin" />
          : mode === "login" ? t("login.loginAction") : mode === "signup" ? t("login.signupAction") : t("login.sendReset")}
      </Button>

      {mode === "reset" && (
        <button
          type="button"
          onClick={() => {
            setResetMode(false)
            setErrorKey(null)
            setFieldErrors({})
          }}
          className="mx-auto inline-flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" />
          {t("login.backToLogin")}
        </button>
      )}
    </form>
  )
}

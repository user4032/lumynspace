"use client"

import { useId, useRef, useState } from "react"
import Link from "next/link"
import { CheckCircle2, CircleHelp, LifeBuoy, Loader2, MessageCircle, Send } from "lucide-react"
import { AnimatePresence, motion, useReducedMotion } from "framer-motion"
import { SUPPORT_MEDIA, SUPPORT_MEDIA_HELP, supportFileError } from "@/lib/support-media"
import { SupportChat } from "./support-chat"
import { usePublicAccount } from "./public-account"
import { Button } from "./ui/button"
import { Input } from "./ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "./ui/popover"
import { SupportMediaField, type SupportMediaItem } from "./support-media-field"
import { FieldTooltip } from "./auth/field-tooltip"
import { validateSupportFields, type SupportField, type SupportFieldErrors } from "@/lib/support-validation"

export function SupportForm() {
  const account = usePublicAccount()
  const reduce = useReducedMotion()
  const validationId = useId()
  const [fieldErrors, setFieldErrors] = useState<SupportFieldErrors>({})
  const [activeField, setActiveField] = useState<SupportField | null>(null)
  const [media, setMedia] = useState<SupportMediaItem[]>([]), [mediaError, setMediaError] = useState("")
  const [sentEmail, setSentEmail] = useState("")
  const currentMedia = useRef<SupportMediaItem[]>([])
  const [email, setEmail] = useState<string | null>(null), [name, setName] = useState("")
  const [subject, setSubject] = useState(""), [message, setMessage] = useState(""), [company, setCompany] = useState("")
  const [pending, setPending] = useState(false), [error, setError] = useState(""), [reference, setReference] = useState("")
  const [thread, setThread] = useState<{ id: string; token: string; subject: string; message: string } | null>(null)
  const attempt = useRef<{ fingerprint: string; id: string } | null>(null)
  const busy = useRef(false)
  const transition = { duration: reduce ? 0 : 0.2, ease: "easeOut" as const }
  const fieldId = (field: SupportField) => `${validationId}-support-${field}`
  const fieldAttributes = (field: SupportField) => ({
    id: fieldId(field), "aria-invalid": Boolean(fieldErrors[field]), "aria-describedby": fieldErrors[field] ? `${fieldId(field)}-error` : undefined,
    onFocus: () => setActiveField(field), onBlur: () => setActiveField(current => current === field ? null : current),
  })
  const fieldMessage = (field: SupportField) => fieldErrors[field] ? <span id={`${fieldId(field)}-error`} className="block text-xs font-normal text-destructive">{fieldErrors[field]}</span> : null
  const clearFieldError = (field: SupportField) => setFieldErrors(current => current[field] ? { ...current, [field]: undefined } : current)
  function addMedia(files: File[]) {
    if (busy.current) return
    const next = [...currentMedia.current], errors: string[] = []
    for (const file of files) {
      if (next.some(item => item.file.name === file.name && item.file.size === file.size && item.file.lastModified === file.lastModified)) continue
      const invalid = supportFileError(file)
      if (invalid) { errors.push(`${file.name}: ${invalid}`); continue }
      if (next.length >= SUPPORT_MEDIA.maxFiles) { errors.push("Можна прикріпити до 5 файлів."); break }
      if (next.reduce((sum, item) => sum + item.file.size, 0) + file.size > SUPPORT_MEDIA.maxTotalBytes) { errors.push("Загальний розмір вкладень — максимум 12 МБ."); continue }
      next.push({ id: crypto.randomUUID(), file })
    }
    currentMedia.current = next; setMedia(next); setMediaError([...new Set(errors)].join(" "))
  }
  if (reference) return <motion.section id="support" initial={reduce ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={transition} className="mt-10 scroll-mt-28 rounded-3xl border bg-card p-6 sm:p-8" aria-live="polite">
    <div className="flex items-start gap-4"><motion.div initial={reduce ? false : { scale: 0.6 }} animate={{ scale: 1 }} transition={transition}><CheckCircle2 className="size-10 text-brand" /></motion.div><div className="min-w-0"><h2 className="text-xl font-semibold">Звернення надіслано</h2><p className="mt-2 text-sm leading-relaxed text-muted-foreground">Номер звернення: <strong>{reference}</strong>. Відповідь прийде на {sentEmail} — або просто продовжте діалог нижче.</p></div></div>
    {thread && <div className="mt-6 overflow-hidden rounded-3xl border bg-background shadow-sm">
      <div className="flex items-center gap-3 border-b bg-muted/30 px-5 py-4"><span className="grid size-9 shrink-0 place-items-center rounded-2xl bg-brand/10 text-brand"><MessageCircle className="size-4" /></span><div className="min-w-0 flex-1"><p className="text-sm font-medium">Чат підтримки · #{reference}</p><p className="truncate text-xs text-muted-foreground">Ваше звернення «{thread.subject}»</p></div><span className="hidden rounded-full bg-brand/10 px-3 py-1 text-[11px] text-brand sm:inline">Без входу в акаунт</span></div>
      <div className="px-5 py-5"><div className="max-w-[85%] rounded-2xl rounded-bl-md border bg-muted/40 px-4 py-3"><p className="mb-1 text-[11px] font-medium text-muted-foreground">Ви</p><p className="text-sm leading-relaxed whitespace-pre-wrap wrap-anywhere">{thread.message}</p></div></div>
      <SupportChat ticketId={thread.id} token={thread.token} compact />
    </div>}
    <div className="mt-5 flex flex-wrap gap-3"><Button asChild variant="outline" className="rounded-full"><Link href="/support">Мої звернення</Link></Button><Button type="button" variant="ghost" className="rounded-full" onClick={() => { setReference(""); setThread(null); setSubject(""); setMessage(""); attempt.current = null }}>Написати ще</Button></div>
  </motion.section>
  return <motion.section id="support" initial={reduce ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={transition} className="mt-10 scroll-mt-28 rounded-3xl border bg-card p-6 shadow-sm transition-[border-color,box-shadow] duration-200 focus-within:border-brand/25 focus-within:shadow-md motion-reduce:transition-none sm:p-8">
    <div className="flex items-center gap-3"><motion.span whileHover={reduce ? undefined : { rotate: 15 }} transition={transition} className="grid size-11 shrink-0 place-items-center rounded-2xl bg-brand/10 text-brand"><LifeBuoy className="size-6" /></motion.span><div className="min-w-0 flex-1"><h2 className="text-xl font-semibold">Написати в підтримку</h2><p className="mt-1 text-sm text-muted-foreground">Опишіть питання — відповімо вам на email.</p></div><Popover><PopoverTrigger asChild><Button type="button" variant="ghost" size="icon-sm" className="shrink-0 rounded-full text-muted-foreground" aria-label="Поради для звернення" title="Що допоможе швидше розібратися?"><CircleHelp className="size-4" /></Button></PopoverTrigger><PopoverContent align="end" className="w-72 p-4"><h3 className="font-medium">Як допомогти нам розібратися</h3><p className="text-xs leading-relaxed text-muted-foreground">Опишіть кроки, пристрій і браузер. Додайте скриншот або короткий запис екрана.</p><p className="text-xs leading-relaxed text-muted-foreground">{SUPPORT_MEDIA_HELP} Не додавайте паролі чи коди входу.</p></PopoverContent></Popover></div>
    <form noValidate className="mt-7 space-y-5" onKeyDown={event => { if (event.key === "Escape" && activeField && fieldErrors[activeField]) { event.preventDefault(); event.stopPropagation(); setActiveField(null) } }} onSubmit={async event => {
      event.preventDefault()
      if (busy.current) return
      const payload = { email: email ?? account.email, name, subject, message, company }
      const errors = validateSupportFields(payload)
      setFieldErrors(errors)
      const first = (["email", "name", "subject", "message"] as const).find(field => errors[field])
      if (first) { setError(""); setActiveField(first); document.getElementById(fieldId(first))?.focus(); return }
      setActiveField(null)
      const selected = currentMedia.current
      const fingerprint = JSON.stringify({ ...payload, media: selected.map(item => item.id) })
      if (attempt.current?.fingerprint !== fingerprint) attempt.current = { fingerprint, id: crypto.randomUUID() }
      busy.current = true; setPending(true); setError("")
      try {
        const body = new FormData()
        for (const [key, value] of Object.entries(payload)) body.set(key, value)
        body.set("requestId", attempt.current.id)
        for (const item of selected) body.append("files", item.file, item.file.name)
        const response = await fetch("/api/support", { method: "POST", body })
        const result = await response.json().catch(() => null)
        if (!response.ok || !result?.ok || !result?.reference) throw new Error(result?.error || "Не вдалося надіслати звернення. Спробуйте ще раз.")
        setSentEmail(payload.email); setReference(result.reference)
        setThread(result.ticketId && result.token ? { id: result.ticketId, token: result.token, subject: payload.subject, message: payload.message } : null)
        currentMedia.current = []; setMedia([])
      } catch (failure) { setError(failure instanceof TypeError ? "Не вдалося з’єднатися із сервером. Текст і вкладення залишилися у формі." : failure instanceof Error ? failure.message : "Не вдалося надіслати звернення.") }
      finally { busy.current = false; setPending(false) }
    }}>
      <fieldset disabled={pending} className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2"><label className="space-y-2 text-sm font-medium"><span>Ваш email *</span><Input {...fieldAttributes("email")} type="email" autoComplete="email" value={email ?? account.email} onChange={event => { setEmail(event.target.value); clearFieldError("email") }} maxLength={254} required placeholder="you@example.com" />{fieldMessage("email")}</label><label className="space-y-2 text-sm font-medium"><span>Ім’я · необов’язково</span><Input {...fieldAttributes("name")} autoComplete="name" value={name} onChange={event => { setName(event.target.value); clearFieldError("name") }} maxLength={80} />{fieldMessage("name")}</label></div>
        <label className="block space-y-2 text-sm font-medium"><span>Тема *</span><Input {...fieldAttributes("subject")} value={subject} onChange={event => { setSubject(event.target.value); clearFieldError("subject") }} minLength={3} maxLength={120} required placeholder="Наприклад, не завантажується відео" />{fieldMessage("subject")}</label>
        <label className="block space-y-2 text-sm font-medium"><span>Повідомлення *</span><textarea {...fieldAttributes("message")} value={message} onChange={event => { setMessage(event.target.value); clearFieldError("message") }} onPaste={event => { const files = [...event.clipboardData.files]; if (files.length) { event.preventDefault(); addMedia(files) } }} minLength={10} maxLength={5000} required rows={7} className="w-full resize-y rounded-xl border bg-background px-3 py-2.5 text-sm leading-relaxed outline-none transition-shadow focus-visible:ring-2 focus-visible:ring-ring aria-invalid:border-destructive motion-reduce:transition-none" placeholder="Що сталося, де саме й які дії до цього призвели?" /><span className="block text-right text-xs font-normal text-muted-foreground">{message.length}/5000</span>{fieldMessage("message")}</label>
        <SupportMediaField items={media} error={mediaError} pending={pending} onAdd={addMedia} onRemove={id => { const next = currentMedia.current.filter(item => item.id !== id); currentMedia.current = next; setMedia(next); setMediaError("") }} />
        <div hidden aria-hidden="true"><label>Company<input value={company} onChange={event => setCompany(event.target.value)} tabIndex={-1} autoComplete="off" /></label></div>
        <p className="text-xs leading-relaxed text-muted-foreground">Email, текст і вкладення надійдуть команді підтримки для відповіді. Не додавайте паролі чи коди входу. <Link href="/privacy" className="underline underline-offset-2">Приватність</Link></p>
        <AnimatePresence initial={false}>{error && <motion.p key="error" role="alert" initial={reduce ? false : { opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={transition} className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">{error}</motion.p>}</AnimatePresence>
        <Button type="submit" size="lg" className="group/send rounded-full" title="Надіслати звернення разом із вибраними файлами">{pending ? <Loader2 className="animate-spin motion-reduce:animate-none" /> : <Send className="size-4 transition-transform group-hover/send:translate-x-0.5 group-hover/send:-translate-y-0.5 motion-reduce:transition-none motion-reduce:group-hover/send:translate-x-0 motion-reduce:group-hover/send:translate-y-0" />}{pending ? "Надсилаємо…" : "Надіслати звернення"}</Button>
      </fieldset>
      <FieldTooltip id={`${validationId}-support-tooltip`} anchorId={fieldId(activeField ?? "email")} message={activeField ? fieldErrors[activeField] : undefined} />
    </form>
  </motion.section>
}

"use client"

import { Check, ChevronDown, Globe } from "lucide-react"
import { toast } from "sonner"
import {
  AVAILABLE_LOCALES,
  LOCALE_LABELS,
  LOCALE_SHORT,
  isAvailableLocale,
  type Locale,
} from "@/lib/i18n/config"
import { useI18n } from "@/lib/i18n/context"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"

export function LanguageSwitcher({
  variant = "compact",
  className,
}: {
  variant?: "compact" | "list"
  className?: string
}) {
  const { locale, t, setLocale } = useI18n()

  const choose = (next: Locale) => {
    if (next === locale || !isAvailableLocale(next)) return
    setLocale(next)
    if (variant === "list") toast.success(t("settings.language.saved"))
  }

  if (variant === "list") {
    return (
      <div className={cn("grid gap-2 sm:grid-cols-2", className)} role="radiogroup" aria-label={t("language.switchAria")}>
        {AVAILABLE_LOCALES.map((code) => {
          const active = code === locale
          return (
            <button
              key={code}
              type="button"
              role="radio"
              data-locale={code}
              aria-checked={active}
              onClick={() => choose(code)}
              className={cn(
                "flex items-center justify-between gap-3 rounded-xl border px-3.5 py-3 text-left text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/60",
                active
                  ? "border-brand/50 bg-brand/10 text-foreground"
                  : "border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              <span className="flex items-center gap-2.5">
                <span className="font-mono text-[10px] tracking-wider text-muted-foreground uppercase">
                  {LOCALE_SHORT[code]}
                </span>
                {LOCALE_LABELS[code]}
              </span>
              {active && <Check className="size-4 text-brand" />}
            </button>
          )
        })}
        <button
          type="button"
          role="radio"
          data-locale="fi"
          disabled
          aria-disabled="true"
          aria-checked={false}
          className="flex cursor-not-allowed items-center justify-between gap-3 rounded-xl border border-dashed px-3.5 py-3 text-left text-sm text-muted-foreground/70"
        >
          <span className="flex items-center gap-2.5">
            <span className="font-mono text-[10px] tracking-wider uppercase">{LOCALE_SHORT.fi}</span>
            {LOCALE_LABELS.fi}
          </span>
          <span className="text-[11px]">{t("language.comingSoon")}</span>
        </button>
      </div>
    )
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          className={cn("language-trigger rounded-full sm:w-auto sm:gap-1.5 sm:px-2.5", className)}
          aria-label={t("language.switchAria")}
        >
          <Globe aria-hidden/>
          <span className="hidden text-xs font-medium sm:inline" aria-hidden>{LOCALE_SHORT[locale]}</span>
          <ChevronDown aria-hidden className="language-chevron hidden size-3 sm:block"/>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={10} className="language-menu w-52 rounded-2xl p-1.5">
        <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
          {t("common.language")}
        </DropdownMenuLabel>
        <DropdownMenuRadioGroup value={locale} onValueChange={value => { if (isAvailableLocale(value)) choose(value) }} aria-label={t("language.switchAria")}>
          {AVAILABLE_LOCALES.map((code) => (
            <DropdownMenuRadioItem key={code} value={code} data-locale={code} className="min-h-10 gap-3 rounded-xl px-3">
              <span className="w-5 text-[11px] text-muted-foreground">
                {LOCALE_SHORT[code]}
              </span>
              <span className="flex-1">{LOCALE_LABELS[code]}</span>
            </DropdownMenuRadioItem>
          ))}
          <DropdownMenuRadioItem value="fi" data-locale="fi" disabled className="min-h-10 gap-3 rounded-xl px-3 text-muted-foreground/70">
            <span className="w-5 text-[11px]">{LOCALE_SHORT.fi}</span>
            <span className="flex-1">{LOCALE_LABELS.fi}</span>
            <span className="text-[10px]">{t("language.comingSoon")}</span>
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

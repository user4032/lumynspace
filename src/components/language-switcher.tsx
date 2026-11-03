"use client"

import { Check, Globe } from "lucide-react"
import { toast } from "sonner"
import { LOCALES, LOCALE_LABELS, LOCALE_SHORT } from "@/lib/i18n/config"
import { useI18n } from "@/lib/i18n/context"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"

/**
 * Перемикач мови.
 *  • compact — іконка в шапці з випадним списком;
 *  • list — сітка кнопок для картки «Мова» в налаштуваннях.
 */
export function LanguageSwitcher({
  variant = "compact",
  className,
}: {
  variant?: "compact" | "list"
  className?: string
}) {
  const { locale, t, setLocale } = useI18n()

  const choose = (next: typeof locale) => {
    if (next === locale) return
    setLocale(next)
    if (variant === "list") toast.success(t("settings.language.saved"))
  }

  if (variant === "list") {
    return (
      <div className={cn("grid gap-2 sm:grid-cols-2", className)} role="radiogroup" aria-label={t("language.switchAria")}>
        {LOCALES.map((code) => {
          const active = code === locale
          return (
            <button
              key={code}
              type="button"
              role="radio"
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
      </div>
    )
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          className={className}
          aria-label={t("language.switchAria")}
        >
          <Globe />
          <span className="sr-only">{LOCALE_SHORT[locale]}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
          {t("common.language")}
        </DropdownMenuLabel>
        {LOCALES.map((code) => (
          <DropdownMenuItem key={code} onSelect={() => choose(code)} className="gap-2">
            <span className="w-6 font-mono text-[10px] tracking-wider text-muted-foreground uppercase">
              {LOCALE_SHORT[code]}
            </span>
            <span className="flex-1">{LOCALE_LABELS[code]}</span>
            {code === locale && <Check className="size-3.5 text-brand" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

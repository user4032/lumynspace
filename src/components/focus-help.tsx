"use client"

import { useId } from "react"
import { HelpCircle } from "lucide-react"
import { Button } from "./ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "./ui/popover"

export function FocusHelp() {
  const titleId = useId()
  return <Popover>
    <PopoverTrigger asChild>
      <Button type="button" variant="ghost" size="icon-sm" className="size-7 text-muted-foreground" aria-label="Як працює режим фокуса?">
        <HelpCircle className="size-3.5" />
      </Button>
    </PopoverTrigger>
    <PopoverContent align="end" sideOffset={8} className="w-72 p-3.5" aria-labelledby={titleId}>
      <h2 id={titleId} className="font-semibold">Режим фокуса</h2>
      <p className="text-xs leading-relaxed text-muted-foreground">Менше відволікань під час читання та спілкування:</p>
      <ul className="list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-muted-foreground">
        <li>Стрічка показує дописи ваших підписок.</li>
        <li>Історії, рекомендації, тренди та публічні лічильники приховані.</li>
        <li>Відео запускаються лише вручну.</li>
      </ul>
      <p className="text-xs leading-relaxed text-muted-foreground">Натисніть листок ще раз, щоб повернути звичайний вигляд. Сповіщення налаштовуються окремо в розділі «Увага та сповіщення».</p>
    </PopoverContent>
  </Popover>
}

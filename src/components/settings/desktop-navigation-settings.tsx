"use client"

import { Check, PanelLeft, PanelTop } from "lucide-react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { useDesktopNavigation } from "@/components/layout/sidebar-controls"
import type { DesktopNavigationMode } from "@/lib/sidebar-preference"
import { cn } from "@/lib/utils"

const options = [
  { value: "menu", title: "Меню в хедері", description: "Відкривається біля логотипа. Підписки — зліва.", icon: PanelTop },
  { value: "sidebar", title: "Панель зліва", description: "Усі розділи завжди поруч. Підписки — справа.", icon: PanelLeft },
] satisfies { value: DesktopNavigationMode; title: string; description: string; icon: typeof PanelLeft }[]

export function DesktopNavigationSettings() {
  const { navigationMode, setNavigationMode } = useDesktopNavigation()
  return <Card id="desktop-navigation" className="hidden scroll-mt-20 gap-0 py-0 lg:flex">
    <CardHeader className="pt-5">
      <CardTitle>Меню на комп’ютері</CardTitle>
      <CardDescription>Змінюється одразу та зберігається в цьому браузері.</CardDescription>
    </CardHeader>
    <CardContent className="pt-4 pb-5">
      <fieldset className="grid grid-cols-2 gap-3">
        <legend className="sr-only">Розташування меню на комп’ютері</legend>
        {options.map(option => {
          const selected = navigationMode === option.value
          return <label key={option.value} className={cn("relative flex cursor-pointer gap-3 rounded-xl border p-4 transition-colors focus-within:ring-2 focus-within:ring-ring", selected ? "border-foreground/40 bg-muted" : "border-transparent bg-muted/40 hover:bg-muted/70")}>
            <input type="radio" name="desktop-navigation" value={option.value} checked={selected} onChange={() => setNavigationMode(option.value)} className="sr-only" />
            <option.icon className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
            <span className="min-w-0 pr-4">
              <span className="block text-sm font-medium">{option.title}</span>
              <span className="mt-1 block text-xs leading-5 text-muted-foreground">{option.description}</span>
            </span>
            {selected && <Check aria-hidden className="absolute top-4 right-3 size-4" />}
          </label>
        })}
      </fieldset>
    </CardContent>
  </Card>
}

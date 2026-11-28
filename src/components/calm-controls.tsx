"use client"

import { useState, useTransition } from "react"
import { Leaf } from "lucide-react"
import { toast } from "sonner"
import { viewerActions, useViewer } from "@/lib/viewer-store"
import { saveCalmPreferences } from "@/lib/actions/calm"
import type { CalmPreferences } from "@/lib/calm-preferences"
import { useI18n } from "@/lib/i18n/context"
import { Button } from "./ui/button"
import { Switch } from "./ui/switch"
import { FocusHelp } from "./focus-help"

export function CalmLayout({ children }: { children: React.ReactNode }) {
  const focus = useViewer(s => s.calm.focus)
  return <div className="group/calm" data-focus={focus}>{children}</div>
}

export function FocusToggle() {
  const focus = useViewer(s => s.calm.focus)
  const [pending,start] = useTransition()
  return <div className="flex items-center"><Button type="button" variant="ghost" size="icon-sm" aria-label="Режим фокуса" title="Режим фокуса" aria-pressed={focus} disabled={pending}
    className={focus ? "bg-brand/10 text-brand" : undefined} onClick={() => {
      viewerActions.setCalm({ focus:!focus })
      start(async () => {
        const result = await saveCalmPreferences({ focus:!focus })
        if (!result.ok) { viewerActions.setCalm({ focus }); toast.error(result.error) }
      })
    }}><Leaf /></Button><FocusHelp /></div>
}

export function CalmSettings() {
  const { t } = useI18n()
  const saved = useViewer(s => s.calm)
  const [edits,setEdits] = useState<Partial<CalmPreferences>>({})
  const [pending,start] = useTransition()
  const prefs = { ...saved,...edits }
  const patch = (next: Partial<CalmPreferences>) => setEdits(current => ({ ...current,...next }))
  const row = (key: keyof CalmPreferences,label: string,description?: string) => <label key={key} className="flex items-center justify-between gap-5 border-b border-border/50 py-3 text-sm last:border-0">
    <span>{label}{description && <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">{description}</span>}</span>
    <Switch checked={prefs[key] === true} disabled={pending} onCheckedChange={value => patch({ [key]:value })} />
  </label>
  return <section id="notifications" className="scroll-mt-20 rounded-xl border bg-card p-5">
    <h2 className="font-semibold">Увага та сповіщення</h2>
    <p className="mt-1 text-sm leading-relaxed text-muted-foreground">Вибір зберігається у вашому акаунті. Вимкнені типи не створюють нових сповіщень; старі залишаються в історії.</p>
    <fieldset disabled={pending} className="mt-3">
      <legend className="sr-only">Типи сповіщень</legend>
      {row("light","Світло й поширення","Реакції групуються у списку сповіщень.")}
      {row("reactionPush","Push про кожну реакцію","За замовчуванням вимкнено. Для отримання реакцій також має бути увімкнений пункт вище.")}
      {row("replies","Відповіді на дописи")}
      {row("follows","Підписки й запити на підписку")}
      {row("friends","Друзі, які приєдналися")}
      {row("messages","Особисті повідомлення")}
      {row("liveToasts",t("settings.notifications.liveToasts"),t("settings.notifications.liveToastsDesc"))}
      {row("weeklyDigest","Тижневий підсумок на email","Один лист із новинами підписок та підсумком реакцій. Лише за вашим вибором.")}
      {row("quietEnabled","Тихі години","У цей час push не надсилаються. Дозволені події залишаються у списку сповіщень.")}
      {prefs.quietEnabled && <div className="grid gap-3 rounded-lg bg-muted/50 p-3 sm:grid-cols-2">
        <label className="text-sm">Від <input type="time" value={prefs.quietStart} onChange={e => patch({ quietStart:e.target.value })} className="mt-1 block w-full rounded-md border bg-background px-3 py-2" /></label>
        <label className="text-sm">До <input type="time" value={prefs.quietEnd} onChange={e => patch({ quietEnd:e.target.value })} className="mt-1 block w-full rounded-md border bg-background px-3 py-2" /></label>
        <label className="text-sm sm:col-span-2">Часовий пояс
          <select value={prefs.timeZone} onChange={e => patch({ timeZone:e.target.value })} className="mt-1 block w-full rounded-md border bg-background px-3 py-2">
            {[...new Set([prefs.timeZone,"Europe/Kyiv","Europe/Warsaw","Europe/Berlin","Europe/London","America/New_York","UTC"])].map(zone => <option key={zone}>{zone}</option>)}
          </select>
        </label>
      </div>}
      {row("focus","Режим фокуса","Ховає історії, рекомендації людей, тренди та публічні лічильники; автовідтворення зупиняється. Кнопка з листком у шапці швидко перемикає цей режим.")}
      {row("autoplay","Автовідтворення відео","У режимі фокуса відео запускаються лише вручну.")}
    </fieldset>
    <Button className="mt-4" disabled={pending || !Object.keys(edits).length} onClick={() => start(async () => {
      const result = await saveCalmPreferences(edits)
      if (!result.ok) { toast.error(result.error); return }
      viewerActions.setCalm(result.mock ? prefs : result.data ?? prefs)
      setEdits({}); toast.success("Налаштування збережено")
    })}>{pending ? "Зберігаємо…" : "Зберегти налаштування"}</Button>
  </section>
}

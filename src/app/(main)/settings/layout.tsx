import { SettingsNav } from "@/components/settings/settings-nav"
import { BackButton } from "@/components/layout/back-button"

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div data-layout="wide" className="settings-layout">
      <div className="settings-back-rail"><BackButton escape className="settings-back-button"/><span className="settings-back-caption" aria-hidden="true">Назад</span></div>
      <div className="settings-layout-body grid min-w-0 gap-6 md:grid-cols-[200px_1fr] md:gap-8">
      <div className="md:col-span-2">
        <h1 className="text-2xl font-semibold tracking-[-0.03em]">Налаштування</h1>
        <p className="mt-1 text-sm text-muted-foreground">Ваш профіль, ваш стиль, ваші правила.</p>
      </div>
      <SettingsNav />
      <div className="min-w-0 space-y-6">{children}</div>
      </div>
    </div>
  )
}

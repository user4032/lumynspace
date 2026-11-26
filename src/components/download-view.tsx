"use client"

import Link from "next/link"
import {useEffect, useRef, useSyncExternalStore} from "react"
import {useSurfaceMotion} from "@/hooks/use-surface-motion"
import {ArrowDownToLine,ArrowRight,Check,Copy,ExternalLink,Monitor,RefreshCw,ShieldCheck} from "lucide-react"
import {Button} from "@/components/ui/button"
import {LegalShell} from "@/components/legal-shell"
import {LogoMark} from "@/components/logo"
import {toast} from "sonner"
import release from "../../desktop/release.json"
import Image from "next/image"
import {Tooltip,TooltipTrigger,TooltipContent} from "@/components/ui/tooltip"

function displayModeChanged(update: () => void) {
  const media = matchMedia("(display-mode: standalone)")
  media.addEventListener("change", update)
  return () => media.removeEventListener("change", update)
}

function downloadPlatform() {
  if (matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone) return "installed"
  if (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)) return "ios"
  if (/Android/i.test(navigator.userAgent)) return "android"
  if (/Windows/.test(navigator.userAgent)) return "windows"
  return "browser"
}

export function DownloadView(){
  const installPrompt = useRef<(Event & { prompt: () => Promise<void> }) | null>(null)
  useEffect(() => {
    function capture(event: Event) {
      if (typeof (event as { prompt?: unknown }).prompt !== "function") return
      event.preventDefault()
      installPrompt.current = event as Event & { prompt: () => Promise<void> }
    }
    window.addEventListener("beforeinstallprompt", capture)
    return () => window.removeEventListener("beforeinstallprompt", capture)
  }, [])
  const platform = useSyncExternalStore(displayModeChanged, downloadPlatform, () => "loading")
  const mobile = platform === "ios" || platform === "android"
  const windows = platform === "windows"
  const content=useRef<HTMLDivElement>(null)
  useSurfaceMotion(content,"download")
  const size=release.size?(release.size/1024/1024).toFixed(1)+" МБ":""
  return <LegalShell><div ref={content} className="download-page">
    <section className="download-hero" aria-labelledby="download-title">
      <div className="download-intro">
        <div className="download-brand"><LogoMark/><span>{windows ? "Lumyn для Windows" : "Lumyn"}</span></div>
        <h1 id="download-title">{windows ? <>Ваш Lumyn.<br/>Тепер на комп’ютері.</> : "Ваш Lumyn завжди поруч."}</h1>
        <p className="download-description">Спілкуйтеся, діліться дописами й повертайтеся до своїх проєктів.</p>
        <div className="download-actions">
          {windows && <Button asChild size="lg" className="public-glass-button download-download"><a href={`/api/download/windows?v=${release.version}`}><ArrowDownToLine/>Завантажити для Windows</a></Button>}
          {mobile && <Button asChild size="lg" className="public-glass-button"><a href="#install-phone" onClick={event => {
            const prompt = installPrompt.current
            if (!prompt) return
            event.preventDefault()
            installPrompt.current = null
            void prompt.prompt().catch(() => document.getElementById("install-phone")?.scrollIntoView())
          }}><ArrowDownToLine/>Встановити на телефон</a></Button>}
          <Link href="/" className="download-browser">{platform === "installed" ? "Повернутися у стрічку" : "Відкрити у браузері"} <ArrowRight aria-hidden/></Link>
        </div>
        {windows && <p className="download-meta"><span>Windows 10 / 11 · x64</span><span>Версія {release.version}{size&&` · ${size}`}</span></p>}
      </div>
      <figure data-surface-reveal className="download-preview">
        <div className="download-preview-frame"><div className="download-previewImage">
          <Image src="/images/desktop-chat-dark.webp?v=20261122-profile" width={1280} height={800} alt="Lumyn для Windows: чат, профіль співрозмовника й ава біля індикатора набору" className="download-darkImage" unoptimized loading="eager"/>
          <Image src="/images/desktop-chat-light.webp?v=20261122-profile" width={1280} height={800} alt="Світла тема Lumyn для Windows з відкритим чатом і профілем співрозмовника" className="download-lightImage" unoptimized loading="eager"/>
        </div></div>
        <figcaption><span className="download-preview-label"><Monitor aria-hidden/>Справжній інтерфейс Lumyn</span><span>Демонстраційна розмова</span></figcaption>
      </figure>
    </section>
    <section data-surface-reveal className="download-features" aria-labelledby="download-features-title">
      <div className="download-section-heading"><h2 id="download-features-title">Звичний Lumyn.<br/>Окреме вікно.</h2><p>Той самий акаунт, ваші дописи й розмови.<br/>Тепер — поруч із рештою ваших програм.</p></div>
      <div className="download-feature-grid">{[{icon:Monitor,title:"Відкривайте одним натисканням",text:"Закріпіть Lumyn на панелі завдань. Розмови та проєкти матимуть власне вікно на робочому столі."},{icon:ShieldCheck,title:"Увійдіть у свій акаунт",text:"Пошта, Google чи GitHub — обирайте звичний спосіб входу. Двофакторний захист працює і в додатку."},{icon:RefreshCw,title:"Отримуйте зміни разом із сайтом",text:"Вебінтерфейс оновлюється разом із Lumyn. Для роботи потрібне підключення до інтернету."}].map(item=><div key={item.title} className="download-feature"><item.icon aria-hidden/><h3>{item.title}</h3><p>{item.text}</p></div>)}</div>
    </section>
    {mobile && <section id="install-phone" className="download-install scroll-mt-20">
      <div><h2>Встановити на {platform === "ios" ? "iPhone або iPad" : "Android"}</h2><ol className="download-steps">
        {(platform === "ios" ? ["Відкрийте Lumyn у Safari.", "Натисніть «Поділитися» та виберіть «На початковий екран».", "Підтвердьте «Додати» й відкрийте Lumyn з іконки."]
          : ["Відкрийте Lumyn у Chrome.", "Відкрийте меню ⋮ та виберіть «Встановити застосунок» або «Додати на головний екран».", "Підтвердьте встановлення й відкрийте Lumyn з іконки."]).map((step,i) => <li key={step}><span>{i+1}</span><p>{step}</p></li>)}
      </ol></div></section>}
    {!mobile && platform !== "installed" && <><section data-surface-reveal className="download-install" aria-labelledby="download-install-title">
      <div><p className="download-section-label">Почати просто</p><h2 id="download-install-title">Три кроки.<br/>І ви у Lumyn.</h2><ol className="download-steps">{[{title:"Завантажте",text:"Відкрийте інсталятор Lumyn для Windows."},{title:"Встановіть",text:"Оберіть місце встановлення й завершіть налаштування."},{title:"Увійдіть",text:"Запустіть Lumyn і увійдіть у свій акаунт."}].map((step,index)=><li key={step.title}><span aria-hidden>{index+1}</span><div><h3>{step.title}</h3><p>{step.text}</p></div></li>)}</ol></div>
      <div className="download-requirements"><h3>Перед встановленням</h3><p>Потрібні .NET Framework 4.8 та Microsoft Edge WebView2 Runtime. Інсталятор перевіряє WebView2 і за потреби встановлює його з офіційного пакета Microsoft.</p><p>Інсталятор поки без цифрового підпису видавця. Windows може показати попередження SmartScreen.</p><p className="download-install-note"><Check aria-hidden/>Встановлюється для поточного користувача</p><a href="https://developer.microsoft.com/microsoft-edge/webview2/" target="_blank" rel="noopener noreferrer">Докладніше про WebView2 <ExternalLink aria-hidden/></a></div>
    </section>
    <details className="download-checksum"><summary>Інсталятор Windows і контрольна сума</summary><a href={`/api/download/windows?v=${release.version}`}>Завантажити для Windows</a><p>{release.filename}</p><div className="download-checksum-value"><code>{release.sha256}</code><Tooltip><TooltipTrigger asChild><Button variant="ghost" size="icon-sm" aria-label="Скопіювати SHA-256" onClick={()=>{void navigator.clipboard.writeText(release.sha256).then(()=>toast.success("Контрольну суму скопійовано")).catch(()=>toast.error("Не вдалося скопіювати. Виділіть суму вручну."))}}><Copy/></Button></TooltipTrigger><TooltipContent>Скопіювати SHA-256</TooltipContent></Tooltip></div></details></>}
    <section data-surface-reveal className="download-help" aria-labelledby="download-help-title"><LogoMark/><h2 id="download-help-title">Потрібна допомога?</h2><p>Якщо щось не вдалося зі встановленням — напишіть нам.<br/>Допоможемо розібратися.</p><Button asChild variant="outline"><Link href="/contact#support">Написати в підтримку <ArrowRight aria-hidden/></Link></Button></section>
  </div></LegalShell>
}

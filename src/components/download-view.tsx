"use client"

import Link from "next/link"
import {useRef} from "react"
import {useSurfaceMotion} from "@/hooks/use-surface-motion"
import {ArrowDownToLine,ArrowRight,Check,Copy,ExternalLink,Monitor,RefreshCw,ShieldCheck} from "lucide-react"
import {Button} from "@/components/ui/button"
import {LegalShell} from "@/components/legal-shell"
import {LogoMark} from "@/components/logo"
import {toast} from "sonner"
import release from "../../desktop/release.json"
import Image from "next/image"
import {Tooltip,TooltipTrigger,TooltipContent} from "@/components/ui/tooltip"

export function DownloadView(){
  const content=useRef<HTMLDivElement>(null)
  useSurfaceMotion(content,"download")
  const size=release.size?(release.size/1024/1024).toFixed(1)+" МБ":""
  return <LegalShell><div ref={content} className="download-page">
    <section className="download-hero" aria-labelledby="download-title">
      <div className="download-intro">
        <div className="download-brand"><span className="download-icon"><LogoMark/></span><span>На вашому комп’ютері</span></div>
        <h1 id="download-title">Lumyn<br/>для Windows</h1>
        <p className="download-description">Дописи, проєкти й розмови — в окремому вікні на робочому столі. Увійдіть у свій акаунт і продовжуйте там, де зупинилися.</p>
        <div className="download-actions">
          <Button asChild size="lg" className="download-download"><a href={`/api/download/windows?v=${release.version}`}><ArrowDownToLine/>Завантажити для Windows</a></Button>
          <Link href="/" className="download-browser">Відкрити у браузері <ArrowRight/></Link>
        </div>
        <p className="download-meta"><span>Windows 10 / 11 · x64</span><span>Версія {release.version}{size&&` · ${size}`}</span></p>
      </div>
      <figure data-surface-reveal className="download-preview">
        <div className="download-previewImage">
          <Image src="/images/desktop-chat-dark.webp?v=20261122-profile" width={1280} height={800} alt="Lumyn для Windows: чат, профіль співрозмовника й ава біля індикатора набору" className="download-darkImage" unoptimized loading="eager"/>
          <Image src="/images/desktop-chat-light.webp?v=20261122-profile" width={1280} height={800} alt="Світла тема Lumyn для Windows з відкритим чатом і профілем співрозмовника" className="download-lightImage" unoptimized loading="eager"/>
        </div>
        <figcaption>Інтерфейс Lumyn для Windows · демонстраційна розмова</figcaption>
      </figure>
    </section>
    <section data-surface-reveal className="download-features" aria-label="Lumyn на комп’ютері">
      {[{icon:Monitor,title:"Своє вікно на робочому столі",text:"Закріпіть Lumyn на панелі завдань і відкривайте одним натисканням."},{icon:ShieldCheck,title:"Ваш акаунт Lumyn",text:"Увійдіть через пошту, Google чи GitHub. Двофакторний захист працює і в додатку."},{icon:RefreshCw,title:"Оновлення разом із Lumyn",text:"Вебінтерфейс отримує зміни разом із сайтом. Для роботи потрібне підключення до інтернету."}].map(item=><div key={item.title} className="download-feature"><item.icon aria-hidden/><h2>{item.title}</h2><p>{item.text}</p></div>)}
    </section>
    <section data-surface-reveal className="download-install" aria-labelledby="download-install-title">
      <div><h2 id="download-install-title">Три кроки до запуску</h2><ol className="download-steps">{["Завантажте й відкрийте інсталятор Lumyn.","Оберіть місце встановлення й завершіть налаштування.","Запустіть Lumyn і увійдіть у свій акаунт."].map((text,index)=><li key={text}><span aria-hidden>{index+1}</span><p>{text}</p></li>)}</ol></div>
      <div className="download-requirements"><h3>Перед встановленням</h3><p>Потрібні .NET Framework 4.8 та Microsoft Edge WebView2 Runtime. Інсталятор перевіряє WebView2 і за потреби встановлює його з офіційного пакета Microsoft.</p><p>Інсталятор поки без цифрового підпису видавця. Windows може показати попередження SmartScreen.</p><p className="download-install-note"><Check aria-hidden/>Встановлюється для поточного користувача</p><a href="https://developer.microsoft.com/microsoft-edge/webview2/" target="_blank" rel="noopener noreferrer">Докладніше про WebView2 <ExternalLink aria-hidden/></a></div>
    </section>
    <details className="download-checksum"><summary>Перевірити файл і контрольну суму</summary><p>{release.filename}</p><div className="download-checksum-value"><code>{release.sha256}</code><Tooltip><TooltipTrigger asChild><Button variant="ghost" size="icon-sm" aria-label="Скопіювати SHA-256" onClick={()=>{void navigator.clipboard.writeText(release.sha256).then(()=>toast.success("Контрольну суму скопійовано")).catch(()=>toast.error("Не вдалося скопіювати. Виділіть суму вручну."))}}><Copy/></Button></TooltipTrigger><TooltipContent>Скопіювати SHA-256</TooltipContent></Tooltip></div></details>
    <section className="download-help" aria-labelledby="download-help-title"><div><h2 id="download-help-title">Потрібна допомога?</h2><p>Напишіть нам, якщо виникне питання зі встановленням</p></div><Button asChild variant="outline"><Link href="/contact#support">Написати в підтримку <ArrowRight/></Link></Button></section>
  </div></LegalShell>
}

"use client"

import Link from "next/link"
import {ArrowDownToLine,ArrowRight,Check,Copy,ExternalLink,Monitor,ShieldCheck,Sparkles} from "lucide-react"
import {Button} from "@/components/ui/button"
import {LegalShell} from "@/components/legal-shell"
import {LogoMark} from "@/components/logo"
import {toast} from "sonner"
import release from "../../desktop/release.json"
import Image from "next/image"
import {Tooltip,TooltipTrigger,TooltipContent} from "@/components/ui/tooltip"

export function DownloadView(){
  const size=release.size?(release.size/1024/1024).toFixed(1)+" МБ":""
  return <LegalShell><div className="download-page">
    <div className="download-ambient" aria-hidden/>
    <div className={`download-hero mx-auto max-w-2xl text-center`}><div className={`download-icon mx-auto mb-7 grid size-20 place-items-center rounded-3xl border bg-card`}><LogoMark className="size-12"/></div><p className="text-xs font-medium tracking-widest text-muted-foreground uppercase">Lumyn для Windows</p><h1 className="mt-4 text-4xl leading-tight font-semibold tracking-tight sm:text-6xl">Ваш простір.<br/><span className="download-title">У власному вікні.</span></h1><p className="mx-auto mt-6 max-w-lg text-base leading-7 text-muted-foreground">Дописи, проєкти й розмови — поруч на робочому столі. Увійдіть у свій акаунт і продовжуйте там, де зупинилися.</p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3"><Button asChild size="lg" className={`download-download group/download h-12 rounded-full px-6`}><a href={`/api/download/windows?v=${release.version}`}><ArrowDownToLine className="transition-transform group-hover/download:translate-y-0.5 motion-reduce:transition-none"/>Завантажити для Windows</a></Button><Button asChild variant="outline" size="lg" className="h-12 rounded-full px-6"><Link href="/">Відкрити у браузері <ArrowRight/></Link></Button></div><p className="mt-4 text-xs leading-6 text-muted-foreground">Windows 10 / 11 · x64 · Версія {release.version}{size&&` · ${size}`}</p>
    </div>
    <figure className="download-preview">
      <div className="download-previewImage">
        <Image src="/images/desktop-chat-dark.webp" width={1280} height={800} alt="Lumyn на робочому столі: навігація, список розмов і чат із бульбашками повідомлень" className="download-darkImage" unoptimized/>
        <Image src="/images/desktop-chat-light.webp" width={1280} height={800} alt="Світла тема Lumyn: список розмов, повідомлення й поле введення" className="download-lightImage" unoptimized/>
      </div>
      <figcaption className="mt-4 text-center text-xs leading-5 text-muted-foreground">Справжній інтерфейс Lumyn · демонстраційна розмова</figcaption>
    </figure>
    <div className="mt-14 grid gap-4 sm:grid-cols-3">{[{icon:Monitor,title:"Окреме вікно",text:"Закріпіть Lumyn на панелі завдань і відкривайте одним натисканням."},{icon:ShieldCheck,title:"Ваш звичний вхід",text:"Email, Google чи GitHub. Перевірки доступу й двофакторний захист залишаються чинними."},{icon:Sparkles,title:"Завжди поруч зі змінами",text:"Вебінтерфейс оновлюється разом із Lumyn. Для роботи потрібне з’єднання з інтернетом."}].map(item=><div key={item.title} className={`download-feature rounded-2xl border bg-card/50 p-6`}><item.icon className="size-5 text-muted-foreground"/><h2 className="mt-4 font-semibold">{item.title}</h2><p className="mt-2 text-sm leading-6 text-muted-foreground">{item.text}</p></div>)}</div>
    <div className="mt-12 grid gap-8 rounded-3xl border p-6 sm:p-8 md:grid-cols-2"><div><h2 className="text-xl font-semibold">Три кроки до запуску</h2><ol className="mt-5 space-y-5">{["Завантажте й відкрийте інсталятор Lumyn.","Оберіть місце встановлення й завершіть налаштування.","Запустіть Lumyn і увійдіть у свій акаунт."].map((text,index)=><li key={text} className={`download-step flex items-start gap-3 text-sm leading-6`}><span className="grid size-6 shrink-0 place-items-center rounded-full bg-muted text-xs">{index+1}</span>{text}</li>)}</ol></div><div className="space-y-4 text-sm leading-6 text-muted-foreground"><p>Потрібні .NET Framework 4.8 та Microsoft Edge WebView2 Runtime. Інсталятор перевіряє наявність WebView2 і за потреби встановлює його з офіційного пакета Microsoft.</p><p>Ця перша версія інсталятора поки без цифрового підпису видавця. Windows може показати попередження SmartScreen.</p><p className="flex items-start gap-2"><Check className="mt-1 size-4 shrink-0"/>Застосунок встановлюється для поточного користувача.</p><a href="https://developer.microsoft.com/microsoft-edge/webview2/" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 underline underline-offset-4">Про WebView2 <ExternalLink className="size-3"/></a></div></div>
    <details className="mt-6 rounded-2xl border p-5 text-sm"><summary className="cursor-pointer font-medium">Перевірити файл і контрольну суму</summary><p className="mt-4 text-xs text-muted-foreground">{release.filename}</p><div className="mt-2 flex items-start gap-2"><code className="min-w-0 flex-1 text-xs leading-6 break-all">{release.sha256}</code><Tooltip><TooltipTrigger asChild><Button variant="ghost" size="icon-sm" aria-label="Скопіювати SHA-256" onClick={()=>{void navigator.clipboard.writeText(release.sha256).then(()=>toast.success("Контрольну суму скопійовано")).catch(()=>toast.error("Не вдалося скопіювати. Виділіть суму вручну."))}}><Copy/></Button></TooltipTrigger><TooltipContent>Скопіювати SHA-256</TooltipContent></Tooltip></div></details>
    <p className="mt-8 text-center text-sm text-muted-foreground">Потрібна допомога зі встановленням? <Link href="/contact#support" className={`download-help text-foreground underline`}>Напишіть у підтримку</Link>.</p>
  </div></LegalShell>
}

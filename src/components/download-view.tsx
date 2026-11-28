"use client"

import Link from "next/link"
import { useEffect, useRef, useSyncExternalStore } from "react"
import { useSurfaceMotion } from "@/hooks/use-surface-motion"
import { ArrowDownToLine, ArrowRight, Check, Copy, ExternalLink, Monitor, RefreshCw, ShieldCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { LegalShell } from "@/components/legal-shell"
import { LogoMark } from "@/components/logo"
import { toast } from "sonner"
import release from "../../desktop/release.json"
import Image from "next/image"
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip"
import { useI18n } from "@/lib/i18n/context"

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

export function DownloadView() {
  const { t, locale } = useI18n()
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
  const content = useRef<HTMLDivElement>(null)
  useSurfaceMotion(content, "download")
  const size = release.size
    ? `${new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(release.size / 1024 / 1024)} ${t("download.sizeUnit")}`
    : ""
  const phoneStepKeys = platform === "ios"
    ? ["download.phone.ios.1", "download.phone.ios.2", "download.phone.ios.3"] as const
    : ["download.phone.android.1", "download.phone.android.2", "download.phone.android.3"] as const
  const setupSteps = [
    { title: t("download.steps.1Title"), text: t("download.steps.1Text") },
    { title: t("download.steps.2Title"), text: t("download.steps.2Text") },
    { title: t("download.steps.3Title"), text: t("download.steps.3Text") },
  ]
  const features = [
    { icon: Monitor, title: t("download.feature.oneTitle"), text: t("download.feature.oneText") },
    { icon: ShieldCheck, title: t("download.feature.twoTitle"), text: t("download.feature.twoText") },
    { icon: RefreshCw, title: t("download.feature.threeTitle"), text: t("download.feature.threeText") },
  ]

  return <LegalShell>
    <div ref={content} className="download-page">
      <section className="download-hero" aria-labelledby="download-title">
        <div className="download-intro">
          <div className="download-brand"><LogoMark /><span>{windows ? t("download.brand.windows") : "Lumyn"}</span></div>
          <h1 id="download-title">
            {windows
              ? <>{t("download.title.windowsFirst")}<br />{t("download.title.windowsSecond")}</>
              : t("download.title.default")}
          </h1>
          <p className="download-description">{t("download.description")}</p>
          <div className="download-actions">
            {windows && <Button asChild size="lg" className="public-glass-button download-download">
              <a href={`/api/download/windows?v=${release.version}`}><ArrowDownToLine />{t("download.action.windows")}</a>
            </Button>}
            {mobile && <Button asChild size="lg" className="public-glass-button">
              <a href="#install-phone" onClick={event => {
                const prompt = installPrompt.current
                if (!prompt) return
                event.preventDefault()
                installPrompt.current = null
                void prompt.prompt().catch(() => document.getElementById("install-phone")?.scrollIntoView())
              }}><ArrowDownToLine />{t("download.action.installPhone")}</a>
            </Button>}
            <Link href="/" className="download-browser">
              {platform === "installed" ? t("download.action.backToFeed") : t("download.action.openBrowser")} <ArrowRight aria-hidden />
            </Link>
          </div>
          {windows && <p className="download-meta">
            <span>{t("download.windows.requirement")}</span>
            <span>{t("download.windows.versionSize", { version: release.version, details: size ? ` · ${size}` : "" })}</span>
          </p>}
        </div>
        <figure data-surface-reveal className="download-preview">
          <div className="download-preview-frame">
            <div className="download-previewImage">
              <Image src="/images/desktop-chat-dark.webp?v=20261122-profile" width={1280} height={800} alt={t("download.preview.darkAlt")} className="download-darkImage" unoptimized loading="eager" />
              <Image src="/images/desktop-chat-light.webp?v=20261122-profile" width={1280} height={800} alt={t("download.preview.lightAlt")} className="download-lightImage" unoptimized loading="eager" />
            </div>
          </div>
          <figcaption>
            <span className="download-preview-label"><Monitor aria-hidden />{t("download.preview.caption")}</span>
            <span>{t("download.preview.demo")}</span>
          </figcaption>
        </figure>
      </section>

      <section data-surface-reveal className="download-features" aria-labelledby="download-features-title">
        <div className="download-section-heading">
          <h2 id="download-features-title">{t("download.features.headingFirst")}<br />{t("download.features.headingSecond")}</h2>
          <p>{t("download.features.descriptionFirst")}<br />{t("download.features.descriptionSecond")}</p>
        </div>
        <div className="download-feature-grid">
          {features.map(item => <div key={item.title} className="download-feature">
            <item.icon aria-hidden />
            <h3>{item.title}</h3>
            <p>{item.text}</p>
          </div>)}
        </div>
      </section>

      {mobile && <section id="install-phone" className="download-install scroll-mt-20">
        <div>
          <h2>{t("download.phone.heading", { platform: t(platform === "ios" ? "download.platform.ios" : "download.platform.android") })}</h2>
          <ol className="download-steps">
            {phoneStepKeys.map((key, index) => <li key={key}><span>{index + 1}</span><p>{t(key)}</p></li>)}
          </ol>
        </div>
      </section>}

      {!mobile && platform !== "installed" && <>
        <section data-surface-reveal className="download-install" aria-labelledby="download-install-title">
          <div>
            <p className="download-section-label">{t("download.steps.label")}</p>
            <h2 id="download-install-title">{t("download.steps.headingFirst")}<br />{t("download.steps.headingSecond")}</h2>
            <ol className="download-steps">
              {setupSteps.map((step, index) => <li key={step.title}>
                <span aria-hidden>{index + 1}</span>
                <div><h3>{step.title}</h3><p>{step.text}</p></div>
              </li>)}
            </ol>
          </div>
          <div className="download-requirements">
            <h3>{t("download.requirements.title")}</h3>
            <p>{t("download.requirements.body")}</p>
            <p>{t("download.requirements.warning")}</p>
            <p className="download-install-note"><Check aria-hidden />{t("download.requirements.note")}</p>
            <a href="https://developer.microsoft.com/microsoft-edge/webview2/" target="_blank" rel="noopener noreferrer">
              {t("download.requirements.webview")} <ExternalLink aria-hidden />
            </a>
          </div>
        </section>
        <details className="download-checksum">
          <summary>{t("download.checksum.summary")}</summary>
          <a href={`/api/download/windows?v=${release.version}`}>{t("download.action.windows")}</a>
          <p>{release.filename}</p>
          <div className="download-checksum-value">
            <code>{release.sha256}</code>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon-sm" aria-label={t("download.checksum.copy")} onClick={() => {
                  void navigator.clipboard.writeText(release.sha256)
                    .then(() => toast.success(t("download.checksum.copied")))
                    .catch(() => toast.error(t("download.checksum.copyFailed")))
                }}><Copy /></Button>
              </TooltipTrigger>
              <TooltipContent>{t("download.checksum.copy")}</TooltipContent>
            </Tooltip>
          </div>
        </details>
      </>}

      <section data-surface-reveal className="download-help" aria-labelledby="download-help-title">
        <LogoMark />
        <h2 id="download-help-title">{t("download.help.title")}</h2>
        <p>{t("download.help.body")}</p>
        <Button asChild variant="outline"><Link href="/contact#support">{t("download.help.action")} <ArrowRight aria-hidden /></Link></Button>
      </section>
    </div>
  </LegalShell>
}

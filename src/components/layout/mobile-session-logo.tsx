"use client"

import { useEffect, useState, type CSSProperties } from "react"
import { LogoMark } from "@/components/logo"
import { claimMobileBrandIntro } from "@/lib/mobile-brand-session"

export function MobileSessionLogo() {
  const [phase, setPhase] = useState<"pending" | "intro" | "compact">("pending")
  useEffect(() => {
    const mobile = window.matchMedia("(max-width: 767px)")
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)")
    let frame = 0
    const activate = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        if (!mobile.matches || document.documentElement.hasAttribute("data-lumyn-desktop")) return
        let first = false
        try { first = claimMobileBrandIntro(window.sessionStorage) } catch {}
        setPhase(first && !reduce.matches ? "intro" : "compact")
      })
    }
    activate()
    mobile.addEventListener("change", activate)
    reduce.addEventListener("change", activate)
    return () => { cancelAnimationFrame(frame); mobile.removeEventListener("change", activate); reduce.removeEventListener("change", activate) }
  }, [])
  return <span role="img" aria-label="Lumyn" className="mobile-session-logo" data-phase={phase}>
    <span className="mobile-session-logo-track" onAnimationEnd={event => { if (event.animationName === "lumyn-mobile-logo-center") setPhase("compact") }}>
      <LogoMark className="mobile-session-logo-mark" />
      <span aria-hidden="true" className="mobile-session-logo-word">{"Lumyn".split("").map((letter, index) => <span key={index} style={{ "--letter-index": index } as CSSProperties}>{letter}</span>)}</span>
    </span>
  </span>
}

import Image from "next/image"
import { Globe } from "lucide-react"
import { LogoMark } from "@/components/logo"
import type { BrowserKind } from "@/lib/device-sessions"

const browserAssets = {
  chrome: "chrome",
  edge: "edge",
  firefox: "firefox",
  safari: "safari",
  opera: "opera",
  samsung: "samsung-internet",
} as const

export function BrowserLogo({ kind }: { kind: BrowserKind }) {
  if (kind === "lumyn") return <LogoMark className="size-4" />
  if (kind === "other") return <Globe className="size-4" aria-hidden="true" />
  return <Image src={`/browser-logos/${browserAssets[kind]}.png`} alt="" width={20} height={20} className="size-5 object-contain" unoptimized />
}

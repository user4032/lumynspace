"use client"

import { useState } from "react"
import { Check, Copy } from "lucide-react"

export function ArticleCode({ code, language }: { code: string; language?: string }) {
  const [copied, setCopied] = useState(false)
  const [failed, setFailed] = useState(false)
  async function copy() {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true); setFailed(false)
      setTimeout(() => setCopied(false), 1600)
    } catch { setFailed(true) }
  }
  return <div className="my-5 min-w-0 overflow-hidden rounded-xl border bg-muted/40">
    <div className="flex items-center justify-between gap-3 border-b px-4 py-2 font-mono text-xs text-muted-foreground"><span>{language || "Код"}</span><button type="button" onClick={copy} className="inline-flex items-center gap-1.5 rounded px-2 py-1 hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring" aria-label="Скопіювати код">{copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}{copied ? "Скопійовано" : "Копіювати"}</button></div>
    <pre tabIndex={0} aria-label="Блок коду" className="overflow-x-auto p-4 text-[13px] leading-6 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"><code>{code}</code></pre>
    {failed && <p role="status" className="px-4 pb-3 text-xs text-muted-foreground">Виділіть код і скопіюйте вручну.</p>}
  </div>
}

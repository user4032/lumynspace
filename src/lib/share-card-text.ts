import { articlePlainText } from "@/lib/article-markdown"

export function shareCardPlainText(content: string) {
  return articlePlainText(content).replace(/\s+/g, " ").trim()
}

export function shareCardText(content: string, hasMedia: boolean, hasVideo: boolean, limit = 280) {
  const clean = shareCardPlainText(content)
  if (clean.length > limit) return `${clean.slice(0, limit)}…`
  return clean || (hasMedia ? (hasVideo ? "Допис із відео" : "Допис із вкладенням") : "Допис")
}

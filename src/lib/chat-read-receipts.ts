import type { Message } from "@/types"

export type MessageDeliveryState = "queued" | "sending" | "failed" | "sent" | "read"

function readStamp(value?: string | null): bigint | null {
  const milliseconds = Date.parse(value ?? "")
  if (!Number.isFinite(milliseconds)) return null
  const fraction = value?.match(/\.(\d+)(?:Z|[+-]\d{2}:\d{2})$/)?.[1] ?? ""
  return BigInt(milliseconds) * BigInt(1000) + BigInt(fraction.padEnd(6, "0").slice(3, 6))
}

export function messageDeliveryState(message: Pick<Message, "delivery" | "createdAt">, peerReadAt?: string | null): MessageDeliveryState {
  if (message.delivery) return message.delivery
  const read = readStamp(peerReadAt), sent = readStamp(message.createdAt)
  return read !== null && sent !== null && read >= sent ? "read" : "sent"
}

export function newerReadAt(current?: string | null, next?: string | null): string | null {
  const previous = readStamp(current), incoming = readStamp(next)
  if (incoming === null) return previous !== null ? current! : null
  return previous === null || incoming > previous ? next! : current!
}

export function observeChatReads(root: HTMLElement, initialReadAt: string | undefined, onRead: (id: string) => Promise<{ ok: boolean }>) {
  let watermark = readStamp(initialReadAt) ?? BigInt(0)
  let disposed = false, running = false
  let timer: ReturnType<typeof setTimeout> | undefined
  const active = () => document.visibilityState === "visible" && document.hasFocus() && navigator.onLine && !root.closest('[aria-hidden="true"],[inert]')
  const check = async () => {
    if (disposed || running || !active()) return
    const bounds = root.getBoundingClientRect(), top = Math.max(0, bounds.top), bottom = Math.min(window.innerHeight, bounds.bottom)
    let latest: { id: string; at: bigint } | undefined
    for (const element of root.querySelectorAll<HTMLElement>("[data-receipt-id]")) {
      const at = readStamp(element.dataset.receiptAt), rect = element.getBoundingClientRect()
      const visible = Math.min(bottom, rect.bottom) - Math.max(top, rect.top)
      if (at === null || at <= watermark || rect.width <= 0 || rect.height <= 0 || visible < Math.min(80, rect.height / 2)) continue
      if (!latest || at > latest.at) latest = { id: element.dataset.receiptId!, at }
    }
    if (!latest) return
    running = true
    try { const result = await onRead(latest.id); if (result.ok && !disposed && latest.at > watermark) watermark = latest.at } catch {}
    finally { running = false }
  }
  const schedule = () => { clearTimeout(timer); timer = setTimeout(() => void check(), 300) }
  root.addEventListener("scroll", schedule, { passive: true })
  root.addEventListener("load", schedule, true)
  window.addEventListener("focus", schedule)
  window.addEventListener("online", schedule)
  window.addEventListener("resize", schedule)
  document.addEventListener("visibilitychange", schedule)
  const retry = setInterval(() => void check(), 5000)
  schedule()
  return () => {
    disposed = true; clearTimeout(timer); clearInterval(retry)
    root.removeEventListener("scroll", schedule); root.removeEventListener("load", schedule, true)
    window.removeEventListener("focus", schedule); window.removeEventListener("online", schedule); window.removeEventListener("resize", schedule)
    document.removeEventListener("visibilitychange", schedule)
  }
}

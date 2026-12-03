"use client"

import dynamic from "next/dynamic"
import { useEffect, useId, useState, useSyncExternalStore } from "react"
import { Clapperboard, Loader2, RotateCw, UserRound, Users, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { ChatInfoPanel } from "./chat-info-panel"
import type { useChatWallpaper } from "./chat-wallpaper"
import { loadChatClips } from "@/lib/actions/chat-clips"
import type { Conversation, Message, Post } from "@/types"

const ClipsFeed = dynamic(() => import("@/components/clips/clips-feed").then(module => module.ClipsFeed))
const query = "(min-width: 1280px)"
function subscribe(listener: () => void) {
  if (typeof window.matchMedia !== "function") return () => {}
  const media = window.matchMedia(query)
  media.addEventListener("change", listener)
  return () => media.removeEventListener("change", listener)
}
export function useWideChat() {
  return useSyncExternalStore(subscribe, () => typeof window.matchMedia === "function" && window.matchMedia(query).matches, () => false)
}

export function ChatSidePanel({ mode, onModeChange, conversation, convId, messages, meId, blocked, wallpaper }: {
  mode: "profile" | "clips"
  onModeChange: (mode: "profile" | "clips" | "hidden") => void
  conversation: Conversation
  convId: string
  messages: Message[]
  meId: string
  blocked: boolean
  wallpaper: ReturnType<typeof useChatWallpaper>
}) {
  const id = useId()
  return <aside data-chat-side-panel aria-label="Панель розмови" className="flex h-full w-80 min-w-0 shrink-0 flex-col border-l bg-background 2xl:w-[352px]">
    <div className="flex h-14 shrink-0 items-center gap-2 border-b px-3">
      <div data-side-mode={mode} data-single-tab={conversation.saved || undefined} className={`chat-side-tabs relative grid flex-1 ${conversation.saved ? "grid-cols-1" : "grid-cols-2"} gap-1 rounded-xl bg-muted/60 p-1`} role="tablist" aria-label="Панель розмови">
        {([['profile', conversation.group ? 'Група' : 'Профіль', conversation.group ? Users : UserRound], ['clips', 'Кліпи', Clapperboard]] as const).filter(([key])=>!conversation.saved||key==="clips").map(([key, label, Icon]) => <button key={key} type="button" id={`${id}-${key}`} data-side-mode={key} role="tab" tabIndex={mode === key ? 0 : -1} aria-selected={mode === key} aria-controls={`${id}-panel`} onClick={() => onModeChange(key)} onKeyDown={event => {
          if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return
          event.preventDefault()
          const next = conversation.saved ? "clips" : event.key === "Home" ? "profile" : event.key === "End" ? "clips" : mode === "profile" ? "clips" : "profile"
          onModeChange(next)
          event.currentTarget.parentElement?.querySelector<HTMLButtonElement>(`[data-side-mode="${next}"]`)?.focus()
        }} className="chat-side-tab relative inline-flex h-8 items-center justify-center gap-2 rounded-lg text-xs font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring"><Icon className="size-4"/>{label}</button>)}
      </div>
      <Button type="button" variant="ghost" size="icon-sm" aria-label="Сховати праву панель" title="Сховати праву панель" onClick={() => onModeChange("hidden")}><X/></Button>
    </div>
    <div id={`${id}-panel`} role="tabpanel" aria-labelledby={`${id}-${mode}`} className="min-h-0 flex-1 overflow-hidden">
      <div key={mode} data-side-content={mode} className="chat-side-content h-full min-h-0">
        {mode === "profile" ? <ChatInfoPanel embedded conversation={conversation} convId={convId} messages={messages} meId={meId} blocked={blocked} wallpaper={wallpaper} onClose={() => onModeChange("hidden")}/> : <ChatClipsPane/>}
      </div>
    </div>
  </aside>
}

function ChatClipsPane() {
  const [posts, setPosts] = useState<Post[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let active = true
    void loadChatClips().then(result => {
      if (!active) return
      if (result.ok) setPosts(result.posts)
      else setError(result.error)
    }).catch(() => { if (active) setError("Не вдалося завантажити кліпи.") }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [attempt])
  if (loading) return <div role="status" className="grid h-full place-content-center justify-items-center gap-3 text-sm text-muted-foreground"><Loader2 className="size-5 animate-spin motion-reduce:animate-none"/>Завантажуємо кліпи…</div>
  if (error) return <div className="flex h-full flex-col items-center justify-center gap-4 px-6 text-center"><p role="alert" className="text-sm text-muted-foreground">{error}</p><Button variant="outline" size="sm" onClick={() => { setError(""); setLoading(true); setAttempt(value => value + 1) }}><RotateCw/>Спробувати ще раз</Button></div>
  return <ClipsFeed posts={posts} embedded/>
}

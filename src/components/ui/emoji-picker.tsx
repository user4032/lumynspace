"use client"

import { useState } from "react"
import { Smile } from "lucide-react"
import { cn } from "@/lib/utils"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import dynamic from "next/dynamic"

const ChatGifPanel = dynamic(() => import("@/components/chat/chat-gif-panel").then(module => module.ChatGifPanel), {
  loading: () => <p className="w-72 p-4 text-sm text-muted-foreground">Завантаження GIF…</p>,
})

const EMOJIS = [
  "😀","😂","🥹","😍","🤩","😎","🤔","😅","😭","😡",
  "👍","👎","👏","🙌","🤝","✌️","🤞","💪","🔥","✨",
  "❤️","🧡","💛","💚","💙","💜","🖤","🤍","💔","💯",
  "🎉","🎊","🚀","⭐","🌟","💥","⚡","🌈","☀️","🌙",
]

export function EmojiPicker({
  onPick,
  className,
  onGif,
  onGifUpload,
}: {
  onPick: (emoji: string) => void
  className?: string
  onGif?: (file: File) => void
  onGifUpload?: () => void
}) {
  const [open, setOpen] = useState(false)
  const [tab, setTab] = useState("emoji")

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label="Емодзі"
          className={cn(
            "inline-flex size-8 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground",
            className
          )}
        >
          <Smile className="size-4" />
        </button>
      </PopoverTrigger>
      <PopoverContent side="top" align="start" sideOffset={8} collisionPadding={8} className="z-[60] w-auto p-2">
        {onGif && <div role="tablist" aria-label="Емодзі та GIF" className="mb-2 flex gap-1 border-b pb-2" onKeyDown={event => {
          if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return
          event.preventDefault()
          const next = event.key === "Home" ? "emoji" : event.key === "End" ? "gif" : tab === "gif" ? "emoji" : "gif"
          setTab(next)
          event.currentTarget.querySelector<HTMLButtonElement>(`#chat-${next}-tab`)?.focus()
        }}>
          <button type="button" role="tab" id="chat-emoji-tab" tabIndex={tab === "emoji" ? 0 : -1} aria-selected={tab === "emoji"} aria-controls="chat-emoji-panel" onClick={() => setTab("emoji")} className={cn("rounded-lg px-4 py-2 text-sm", tab === "emoji" && "bg-muted font-semibold")}>Емодзі</button>
          <button type="button" role="tab" id="chat-gif-tab" tabIndex={tab === "gif" ? 0 : -1} aria-selected={tab === "gif"} aria-controls="chat-gif-panel" onClick={() => setTab("gif")} className={cn("rounded-lg px-4 py-2 text-sm", tab === "gif" && "bg-muted font-semibold")}>GIF</button>
        </div>}
        {tab === "gif" && onGif ? <div role="tabpanel" id="chat-gif-panel" aria-labelledby="chat-gif-tab"><ChatGifPanel onPick={file => { onGif(file); setOpen(false) }} onUpload={() => { onGifUpload?.(); setOpen(false) }} /></div> : <div role={onGif ? "tabpanel" : undefined} id={onGif ? "chat-emoji-panel" : undefined} aria-labelledby={onGif ? "chat-emoji-tab" : undefined} className="grid grid-cols-8 gap-1">
          {EMOJIS.map((e) => (
            <button
              key={e}
              type="button"
              className="flex size-8 items-center justify-center rounded-md text-lg hover:bg-muted"
              onClick={() => {
                onPick(e)
                setOpen(false)
              }}
            >
              {e}
            </button>
          ))}
        </div>}
      </PopoverContent>
    </Popover>
  )
}

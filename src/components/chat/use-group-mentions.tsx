"use client"

import { useState, type KeyboardEvent, type RefObject } from "react"
import type { User } from "@/types"
import { mentionAt } from "@/lib/chat-mentions"
import { UserAvatar } from "@/components/user-avatar"

export function useGroupMentions(text: string, setText: (value: string) => void, members: User[] | undefined, composer: RefObject<HTMLDivElement | null>) {
  const [mention, setMention] = useState<ReturnType<typeof mentionAt>>(null)
  const [selected, setSelected] = useState(0)
  const matches = mention && members ? members.filter(user => `${user.username} ${user.name}`.toLocaleLowerCase().includes(mention.query)).slice(0, 6) : []
  const update = (value: string) => { const input = composer.current?.querySelector("textarea"); setMention(members ? mentionAt(value, input?.selectionStart ?? value.length) : null); setSelected(0) }
  const pick = (user: User) => {
    if (!mention) return
    const inserted = `@${user.username} `, next = text.slice(0, mention.start) + inserted + text.slice(mention.end)
    if (next.length > 4000) return
    setText(next); setMention(null)
    requestAnimationFrame(() => { const input = composer.current?.querySelector("textarea"); input?.focus(); input?.setSelectionRange(mention.start + inserted.length, mention.start + inserted.length) })
  }
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (!matches.length || event.nativeEvent.isComposing) return false
    if (event.key === "Escape") { event.preventDefault(); setMention(null); return true }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") { event.preventDefault(); setSelected(value => (value + (event.key === "ArrowDown" ? 1 : -1) + matches.length) % matches.length); return true }
    if (event.key === "Enter" || event.key === "Tab") { event.preventDefault(); pick(matches[Math.min(selected, matches.length - 1)]); return true }
    return false
  }
  const menu = matches.length > 0 && <div role="listbox" aria-label="Згадати учасника" className="absolute inset-x-3 bottom-full z-30 mb-2 overflow-hidden rounded-xl border bg-popover p-1 shadow-xl">{matches.map((user, index) => <button key={user.id} type="button" role="option" aria-selected={selected === index} onPointerDown={event => event.preventDefault()} onClick={() => pick(user)} className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm ${index === selected ? "bg-muted" : "hover:bg-muted/60"}`}><UserAvatar user={user} size="sm"/><span className="min-w-0 truncate">{user.name}<span className="ml-2 text-xs text-muted-foreground">@{user.username}</span></span></button>)}</div>
  return { update, onKeyDown, menu }
}

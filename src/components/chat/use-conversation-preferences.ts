"use client"

import { useEffect, useRef, useState } from "react"
import { getSupabaseBrowserClient } from "@/lib/supabase/client"
import { isMockMode } from "@/lib/env"
import { CHAT_PREFERENCE_CHANGED, emptyConversationPreference, type ConversationPreference, type ConversationPreferenceAction } from "@/lib/chat-organization"
import { setConversationPreference } from "@/lib/actions/chat-organization"
import type { Conversation } from "@/types"

export function useConversationPreferences(owner: string, conversations: Conversation[]) {
  const [state,setState] = useState(() => ({ owner, values: Object.fromEntries(conversations.map(c => [c.id,c.preference ?? emptyConversationPreference()])) }))
  const revision = useRef(0)
  useEffect(() => {
    let active = true, running = false
    const changed = (event: Event) => {
      const detail = (event as CustomEvent<{ owner: string; id: string; value: ConversationPreference }>).detail
      if (!detail || detail.owner !== owner) return
      revision.current++
      setState(previous => ({ owner, values: { ...(previous.owner === owner ? previous.values : {}), [detail.id]:detail.value } }))
    }
    const refresh = async () => {
      if (!active || running || document.visibilityState !== "visible" || !navigator.onLine) return
      if (isMockMode) { try { const values = JSON.parse(localStorage.getItem(`lumyn:mock-chat-preferences:${owner}`) ?? "null"); if (values && typeof values === "object") setState({owner,values}) } catch {} return }
      const client = getSupabaseBrowserClient(); if (!client) return
      running = true; const version = revision.current
      try { const result = await client.from("conversation_preferences").select("*").eq("user_id",owner).abortSignal(AbortSignal.timeout(10000)); if (active && version === revision.current && !result.error) setState({owner, values:Object.fromEntries((result.data ?? []).map(row => [row.conversation_id,{pinnedAt:row.pinned_at,archived:row.archived,markedUnreadAt:row.unread_marked_at}]))}) } catch {} finally { running = false }
    }
    window.addEventListener(CHAT_PREFERENCE_CHANGED,changed); window.addEventListener("focus",refresh); window.addEventListener("online",refresh); document.addEventListener("visibilitychange",refresh)
    const start = setTimeout(() => void refresh(),0), timer = setInterval(() => void refresh(),30000)
    return () => { active=false; clearTimeout(start); clearInterval(timer); window.removeEventListener(CHAT_PREFERENCE_CHANGED,changed); window.removeEventListener("focus",refresh); window.removeEventListener("online",refresh); document.removeEventListener("visibilitychange",refresh) }
  },[owner])
  const values = state.owner === owner ? state.values : {}
  const change = async (id: string, action: ConversationPreferenceAction) => {
    const previous = values[id] ?? emptyConversationPreference()
    const result = await setConversationPreference(id,action,owner,previous.markedUnreadAt)
    if (result.ok) {
      const value = isMockMode ? { pinnedAt:action === "pin" ? previous.pinnedAt ?? new Date().toISOString() : action === "unpin" ? null : previous.pinnedAt,archived:action === "archive" ? true : action === "unarchive" ? false : previous.archived,markedUnreadAt:action === "unread" ? new Date().toISOString() : action === "clear-unread" ? null : previous.markedUnreadAt } : result.data
      if (isMockMode) try { localStorage.setItem(`lumyn:mock-chat-preferences:${owner}`,JSON.stringify({...values,[id]:value})) } catch {}
      window.dispatchEvent(new CustomEvent(CHAT_PREFERENCE_CHANGED,{detail:{owner,id,value}}))
    }
    return result
  }
  return { values,change }
}

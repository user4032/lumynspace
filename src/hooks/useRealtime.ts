"use client"

import { useEffect, useId, useRef } from "react"
import type { RealtimePostgresDeletePayload, RealtimePostgresInsertPayload, RealtimePostgresUpdatePayload } from "@supabase/supabase-js"
import { getSupabaseBrowserClient } from "@/lib/supabase/client"

type Options<Row extends Record<string, unknown>> = {
  table: string
  filter?: string
  enabled?: boolean
  onInsert: (row: Row) => void
  onUpdate?: (row: Row, old: Partial<Row>) => void
  onDelete?: (old: Partial<Row>) => void
}

export function useRealtime<Row extends Record<string, unknown>>({
  table,
  filter,
  enabled = true,
  onInsert,
  onUpdate,
  onDelete,
}: Options<Row>) {
  const insertRef = useRef(onInsert)
  const updateRef = useRef(onUpdate)
  const deleteRef = useRef(onDelete)
  const uid = useId()
  useEffect(() => {
    insertRef.current = onInsert
    updateRef.current = onUpdate
    deleteRef.current = onDelete
  }, [onInsert, onUpdate, onDelete])

  useEffect(() => {
    const supabase = getSupabaseBrowserClient()
    if (!supabase || !enabled) return

    const channel = supabase
      .channel(`rt:${table}:${filter ?? "all"}:${uid}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table, filter },
        (payload: RealtimePostgresInsertPayload<Row>) => insertRef.current(payload.new)
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table, filter },
        (payload: RealtimePostgresUpdatePayload<Row>) => updateRef.current?.(payload.new, payload.old as Partial<Row>)
      )
      .on(
        "postgres_changes",
        { event: "DELETE", schema: "public", table, filter },
        (payload: RealtimePostgresDeletePayload<Row>) => deleteRef.current?.(payload.old as Partial<Row>)
      )
      .subscribe()

    return () => {
      void supabase.removeChannel(channel)
    }
  }, [table, filter, enabled, uid])
}

export function useTypingChannel(conversationId: string, userId: string, onTyping: (userId: string) => void) {
  const cb = useRef(onTyping)
  useEffect(() => {
    cb.current = onTyping
  }, [onTyping])
  const channelRef = useRef<ReturnType<NonNullable<ReturnType<typeof getSupabaseBrowserClient>>["channel"]> | null>(null)

  useEffect(() => {
    const supabase = getSupabaseBrowserClient()
    if (!supabase || !conversationId) return
    const channel = supabase
      .channel(`typing:${conversationId}`)
      .on("broadcast", { event: "typing" }, ({ payload }) => {
        if (payload?.userId && payload.userId !== userId) cb.current(payload.userId as string)
      })
      .subscribe()
    channelRef.current = channel
    return () => {
      channelRef.current = null
      void supabase.removeChannel(channel)
    }
  }, [conversationId, userId])

  return () => {
    void channelRef.current?.send({ type: "broadcast", event: "typing", payload: { userId } })
  }
}

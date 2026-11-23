"use client"

import Link from "next/link"
import { motion, useReducedMotion } from "framer-motion"
import type { User } from "@/types"
import { UserAvatar } from "@/components/user-avatar"
import { users, currentUser } from "@/lib/mock-data"
import { isMockMode } from "@/lib/env"
import { MusicNowCard } from "./music-now-card"

const byId = new Map<string, User>(isMockMode ? [currentUser, ...users].map((u) => [u.id, u]) : [])
export const resolveUsers = (ids: string[] | undefined, pool: User[] = []) => {
  const fromPool = new Map(pool.map((u) => [u.id, u]))
  return [...new Set(ids ?? [])].map((id) => fromPool.get(id) ?? byId.get(id)).filter((u): u is User => Boolean(u)).slice(0, 4)
}

export function TopFour({ ids, pool }: { ids?: string[]; pool?: User[] }) {
  const reduce = useReducedMotion()
  const list = resolveUsers(ids, pool)
  if (!list.length) return null
  return (
    <section className="rounded-xl border bg-card/60 p-3">
      <h3 className="mb-2.5 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        Топ-{list.length}
      </h3>
      <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${list.length}, minmax(0, 1fr))` }}>
        {list.map((u, i) => (
          <motion.div
            key={u.id}
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.05 * i, duration: 0.25 }}
          >
            <Link href={`/${u.username}`} className="group flex flex-col items-center gap-1.5 text-center">
              <span className="relative">
                <UserAvatar user={u} size="xl" className="size-12 transition-transform duration-200 group-hover:scale-105" />
                <span className="absolute -right-1 -bottom-1 grid size-4 place-items-center rounded-full bg-background font-mono text-[9px] font-semibold ring-1 ring-border">
                  {i + 1}
                </span>
              </span>
              <span className="w-full truncate text-[11px] text-muted-foreground group-hover:text-foreground">{u.name.split(" ")[0]}</span>
            </Link>
          </motion.div>
        ))}
      </div>
    </section>
  )
}

export function NowPlaying({ track }: { track?: { title: string; artist: string } | null }) {
  if (!track?.title) return null
  return <MusicNowCard title={track.title} artist={track.artist} />
}

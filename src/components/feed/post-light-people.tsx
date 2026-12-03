"use client"

import Link from "next/link"
import { useEffect, useState, type ReactElement } from "react"
import { listPostLightPeople } from "@/lib/actions/posts"
import { isMockMode } from "@/lib/env"
import { useT } from "@/lib/i18n/context"
import { useMe } from "@/lib/viewer-store"
import { Button } from "@/components/ui/button"
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { UserAvatar } from "@/components/user-avatar"

type PeoplePage = NonNullable<Extract<Awaited<ReturnType<typeof listPostLightPeople>>, { ok: true }>["data"]>

export function PostLightPeople({ postId, lit, children }: { postId: string; lit: boolean; children: ReactElement }) {
  const [open, setOpen] = useState(false)
  const t = useT()
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent aria-describedby={undefined} onClick={event => event.stopPropagation()}>
        <DialogTitle>{t("post.light.people")}</DialogTitle>
        {open && <PeopleList key={postId} postId={postId} lit={lit} />}
      </DialogContent>
    </Dialog>
  )
}

function PeopleList({ postId, lit }: { postId: string; lit: boolean }) {
  const me = useMe()
  const t = useT()
  const [page, setPage] = useState<PeoplePage | null>(null)
  const [offset, setOffset] = useState(0)
  const [retry, setRetry] = useState(0)
  const [pending, setPending] = useState(!isMockMode)
  const [error, setError] = useState(false)

  useEffect(() => {
    if (isMockMode) return
    let active = true
    void listPostLightPeople(postId, offset).then(result => {
      if (!active) return
      if (!result.ok || !result.data) { setError(true); return }
      const next = result.data
      setPage(previous => ({
        nextOffset: next.nextOffset,
        people: offset === 0 ? next.people : [...(previous?.people ?? []), ...next.people.filter(person => !previous?.people.some(row => row.id === person.id))],
      }))
    }).catch(() => { if (active) setError(true) })
      .finally(() => { if (active) setPending(false) })
    return () => { active = false }
  }, [offset, postId, retry])

  const people = isMockMode ? (lit && me.username ? [me] : []) : (page?.people ?? [])
  return (
    <div aria-busy={pending} className="max-h-[60dvh] min-h-12 overflow-y-auto overscroll-contain">
      {people.length > 0 && <ul className="space-y-0.5">
        {people.map(person => <li key={person.id}>
          <DialogClose asChild>
            <Link href={`/${person.username}`} className="flex min-w-0 items-center gap-3 rounded-lg p-2 hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2">
              <UserAvatar user={person} size="md" />
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium">{person.name}</span>
                <span className="block truncate text-xs text-muted-foreground">@{person.username}</span>
              </span>
            </Link>
          </DialogClose>
        </li>)}
      </ul>}
      {isMockMode && <p className="px-2 py-3 text-sm text-muted-foreground">{t("post.light.peopleDemo")}</p>}
      {!isMockMode && !pending && !error && !people.length && <p className="px-2 py-3 text-sm text-muted-foreground">{t("post.light.peopleEmpty")}</p>}
      {pending && <p role="status" className="px-2 py-3 text-sm text-muted-foreground">{t("common.loading")}</p>}
      {error ? (
        <Button variant="ghost" size="sm" className="mt-2" onClick={() => { setError(false); setPending(true); setRetry(value => value + 1) }}>{t("common.retry")}</Button>
      ) : page?.nextOffset != null && !pending && (
        <Button variant="ghost" size="sm" className="mt-2" onClick={() => { setPending(true); setOffset(page.nextOffset!) }}>{t("post.light.morePeople")}</Button>
      )}
    </div>
  )
}

"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { toast } from "sonner"
import { Check, Copy, Lock, Plus, ShieldAlert, Ticket, VolumeX } from "lucide-react"
import type { DmPolicy, User } from "@/types"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { TwoFactor } from "@/components/settings/two-factor"
import { XImport } from "@/components/settings/x-import"
import { InviteStats } from "@/components/settings/invite-stats"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { UserAvatar } from "@/components/user-avatar"
import { Segmented } from "@/components/settings/settings-nav"
import { myInvites, users } from "@/lib/mock-data"
import { isMinor, useViewer, viewerActions } from "@/lib/viewer-store"
import { useNow } from "@/hooks/useNow"
import { createInvite, updatePrivacy } from "@/lib/actions/viewer"
import { useModeration } from "@/components/moderation/use-moderation"
import { isMockMode } from "@/lib/env"
import { getSupabaseBrowserClient } from "@/lib/supabase/client"
import { PUBLIC_PROFILE_COLUMNS, profileRowToUser, type PublicProfileRow } from "@/lib/profiles"
import { useI18n } from "@/lib/i18n/context"
import type { MessageKey } from "@/lib/i18n/messages"

const demoById = new Map(users.map((u) => [u.id, u]))

type InviteItem = { code: string; usedBy: User | null }

async function fetchMyInvites(): Promise<InviteItem[] | null> {
  const supabase = getSupabaseBrowserClient()
  if (!supabase) return null
  const { data: auth } = await supabase.auth.getUser()
  if (!auth.user) return null
  const { data } = await supabase
    .from("invites")
    .select("code, used_by, created_at")
    .eq("inviter_id", auth.user.id)
    .order("created_at", { ascending: true })
  const rows = data ?? []
  const usedIds = rows.map((r) => r.used_by).filter((x): x is string => Boolean(x))
  const { data: profs } = usedIds.length
    ? await supabase.from("profiles").select(PUBLIC_PROFILE_COLUMNS).in("id", usedIds)
    : { data: [] }
  const byId = new Map(((profs ?? []) as PublicProfileRow[]).map((p) => [p.id, profileRowToUser(p)]))
  return rows.map((r) => ({ code: r.code, usedBy: r.used_by ? (byId.get(r.used_by) ?? null) : null }))
}

function useMyInvites() {
  const [items, setItems] = useState<InviteItem[]>(isMockMode ? myInvites : [])
  useEffect(() => {
    if (isMockMode) return
    let cancelled = false
    void fetchMyInvites().then((list) => {
      if (!cancelled && list) setItems(list)
    })
    return () => {
      cancelled = true
    }
  }, [])
  const reload = async () => {
    const list = await fetchMyInvites()
    if (list) setItems(list)
  }
  return { items, reload }
}

const DM_OPTIONS: { value: DmPolicy; label: MessageKey }[] = [
  { value: "everyone", label: "settings.privacy.dm.everyone" },
  { value: "followers", label: "settings.privacy.dm.followers" },
  { value: "nobody", label: "settings.privacy.dm.nobody" },
]

export function PrivacyView() {
  const { t } = useI18n()
  const { privacy, blocked, muted, people = [] } = useViewer()
  const byId = isMockMode ? demoById : new Map(people.map((u) => [u.id, u]))
  const invites = useMyInvites()
  const [creating, setCreating] = useState(false)
  const newInvite = async () => {
    setCreating(true)
    const res = await createInvite()
    setCreating(false)
    if (!res.ok) return toast.error(res.error)
    toast.success(t("settings.privacy.inviteCreated", { code: res.data?.code ?? "" }))
    void invites.reload()
  }
  const { block, mute } = useModeration()
  const now = useNow()
  const minor = isMinor(privacy.birthYear, new Date(now).getFullYear())
  const [copied, setCopied] = useState<string | null>(null)

  const set = async (patch: { isPrivate?: boolean; dmPolicy?: DmPolicy; hideFollowing?: boolean }) => {
    viewerActions.updatePrivacy(patch)
    const res = await updatePrivacy(patch)
    if (!res.ok) toast.error(res.error)
  }

  const copy = (code: string) => {
    void navigator.clipboard?.writeText(code).catch(() => {})
    setCopied(code)
    setTimeout(() => setCopied((c) => (c === code ? null : c)), 1500)
  }

  return (
    <>
      <Card id="account" className="gap-0 py-0">
        <CardHeader className="pt-5">
          <CardTitle>{t("settings.privacy.privateAccount")}</CardTitle>
          <CardDescription>{t("settings.privacy.privateAccountDesc")}</CardDescription>
        </CardHeader>
        <CardContent className="pt-4 pb-5">
          <label className="flex items-center justify-between gap-4 rounded-lg border px-4 py-3">
            <span className="flex items-start gap-3">
              <Lock className="mt-0.5 size-4 text-muted-foreground" />
              <span>
                <span className="block text-sm font-medium">{t("settings.privacy.closedProfile")}</span>
                <span className="block text-xs text-muted-foreground">
                  {minor ? t("settings.privacy.minorClosedDesc") : t("settings.privacy.closedDesc")}
                </span>
              </span>
            </span>
            <Switch checked={minor || privacy.isPrivate} disabled={minor} onCheckedChange={(v) => void set({ isPrivate: v })} aria-label={t("settings.privacy.privateAria")} />
          </label>
        </CardContent>
      </Card>

      <Card className="gap-0 py-0">
        <CardHeader className="pt-5">
          <CardTitle>{t("settings.privacy.whoCanMessage")}</CardTitle>
          <CardDescription>{t("settings.privacy.blockedCannotMessage")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 pt-4 pb-5">
          <Segmented
            id="dm"
            value={privacy.dmPolicy}
            onChange={(v) => void set({ dmPolicy: v })}
            options={DM_OPTIONS.map((o) => ({
              ...o,
              disabled: minor && o.value === "everyone",
              label: t(o.label),
              hint: minor && o.value === "everyone" ? t("settings.privacy.dm.minorHint") : undefined,
            }))}
          />
          <p className="text-xs text-muted-foreground">
            {privacy.dmPolicy === "everyone" && t("settings.privacy.dm.everyoneDesc")}
            {privacy.dmPolicy === "followers" && t("settings.privacy.dm.followersDesc")}
            {privacy.dmPolicy === "nobody" && t("settings.privacy.dm.nobodyDesc")}
          </p>
          <label className="flex items-center justify-between gap-4 border-t pt-3 text-sm">
            {t("settings.privacy.showOnline")}
            <Switch checked={privacy.showOnline} onCheckedChange={(v) => viewerActions.updatePrivacy({ showOnline: v })} aria-label={t("settings.privacy.showOnlineAria")} />
          </label>
          <label className="flex items-center justify-between gap-4 border-t pt-3 text-sm">
            {t("settings.privacy.hideFollowing")}
            <Switch
              checked={privacy.hideFollowing ?? false}
              onCheckedChange={(v) => void set({ hideFollowing: v })}
              aria-label={t("settings.privacy.hideFollowingAria")}
            />
          </label>
        </CardContent>
      </Card>

      <Card className="gap-0 py-0">
        <CardHeader className="pt-5">
          <CardTitle className="flex items-center gap-2">
            <ShieldAlert className="size-4 text-brand" /> {t("settings.privacy.under18")}
          </CardTitle>
          <CardDescription>{t("settings.privacy.under18Desc")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 pt-4 pb-5 text-sm text-muted-foreground">
          <p>{t("settings.privacy.under18Body")}</p>
          <p>{t("settings.privacy.under18Safety")}</p>
          <p className="text-foreground">{t("settings.privacy.under18Help")}</p>
        </CardContent>
      </Card>

      <Card className="gap-0 py-0">
        <CardHeader className="pt-5">
          <CardTitle className="flex items-center gap-2">
            <Ticket className="size-4 text-muted-foreground" /> {t("settings.privacy.invites")}
            <span className="font-mono text-xs font-normal text-muted-foreground">
              {isMockMode ? invites.items.filter((i) => !i.usedBy).length : invites.items.length}/5
            </span>
          </CardTitle>
          <CardDescription>{t("settings.privacy.invitesDesc")}</CardDescription>
        </CardHeader>
        <CardContent className="divide-y pt-2 pb-2">
          {!isMockMode && invites.items.length === 0 && (
            <p className="py-3 text-sm text-muted-foreground">{t("settings.privacy.invitesEmpty")}</p>
          )}
          {invites.items.map((inv) => (
            <div key={inv.code} className="flex items-center gap-3 py-2.5">
              <span className={inv.usedBy ? "font-mono text-sm tracking-wider text-muted-foreground line-through" : "font-mono text-sm tracking-wider"}>{inv.code}</span>
              {inv.usedBy ? (
                <Link href={`/${inv.usedBy.username}`} className="ml-auto flex items-center gap-2 text-xs text-muted-foreground hover:text-foreground">
                  {t("settings.privacy.inviteJoined", { name: inv.usedBy.name.split(" ")[0] })}
                  <UserAvatar user={inv.usedBy} size="sm" className="size-5" />
                </Link>
              ) : (
                <Button variant="ghost" size="xs" className="ml-auto" onClick={() => copy(inv.code)}>
                  {copied === inv.code ? <Check /> : <Copy />} {copied === inv.code ? t("settings.privacy.copied") : t("settings.privacy.copy")}
                </Button>
              )}
            </div>
          ))}
          {!isMockMode && invites.items.length < 5 && (
            <div className="py-2.5">
              <Button variant="secondary" size="sm" disabled={creating} onClick={() => void newInvite()}>
                <Plus /> {t("settings.privacy.newInvite")}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      <InviteStats />
      <PeopleList
        title={t("settings.privacy.blocked")}
        empty={t("settings.privacy.blockedEmpty")}
        ids={blocked}
        byId={byId}
        action={(id) => (
          <Button variant="secondary" size="xs" onClick={() => block({ id, username: byId.get(id)?.username ?? id }, false)}>
            {t("settings.privacy.unblock")}
          </Button>
        )}
      />
      <PeopleList
        title={t("settings.privacy.muted")}
        icon={<VolumeX className="size-4 text-muted-foreground" />}
        empty={t("settings.privacy.mutedEmpty")}
        ids={muted}
        byId={byId}
        action={(id) => (
          <Button variant="secondary" size="xs" onClick={() => mute({ id, username: byId.get(id)?.username ?? id }, false)}>
            {t("settings.privacy.unmute")}
          </Button>
        )}
      />
      <TwoFactor />
      <Card className="gap-0 py-0"><CardHeader className="pt-5"><CardTitle>Пристрої та сесії</CardTitle><CardDescription>Перевірте активні входи до акаунта й завершіть сесії на інших пристроях.</CardDescription></CardHeader><CardContent className="pb-5"><Button asChild variant="outline"><Link href="/settings/devices">Керувати пристроями</Link></Button></CardContent></Card>
      <XImport />
    </>
  )
}

function PeopleList({
  title,
  icon,
  empty,
  ids,
  byId,
  action,
}: {
  title: string
  icon?: React.ReactNode
  empty: string
  ids: string[]
  byId: Map<string, User>
  action: (id: string) => React.ReactNode
}) {
  return (
    <Card className="gap-0 py-0">
      <CardHeader className="pt-5">
        <CardTitle className="flex items-center gap-2">
          {icon}
          {title}
          <span className="font-mono text-xs font-normal text-muted-foreground">{ids.length}</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-2 pb-4">
        {ids.length === 0 ? (
          <p className="text-sm text-muted-foreground">{empty}</p>
        ) : (
          <ul className="divide-y">
            {ids.map((id) => {
              const u = byId.get(id)
              return (
                <li key={id} className="flex items-center gap-3 py-2.5">
                  {u ? (
                    <Link href={`/${u.username}`} className="flex min-w-0 flex-1 items-center gap-3">
                      <UserAvatar user={u} size="md" />
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium">{u.name}</span>
                        <span className="block truncate text-xs text-muted-foreground">@{u.username}</span>
                      </span>
                    </Link>
                  ) : (
                    <span className="flex-1 font-mono text-sm">{id}</span>
                  )}
                  {action(id)}
                </li>
              )
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}

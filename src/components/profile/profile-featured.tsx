"use client"

import Link from "next/link"
import { useState } from "react"
import { ArrowUpRight, Pin } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { useT } from "@/lib/i18n/context"
import { updateProfile } from "@/lib/actions/viewer"
import type { ProfileFeatureItem } from "@/lib/profile-feature"
import { viewerActions } from "@/lib/viewer-store"

const keyFor = (item: ProfileFeatureItem) => `${item.kind}:${item.id}`

export function ProfileFeatured({ item, options, owner, ownerId }: {
  item?: ProfileFeatureItem
  options: ProfileFeatureItem[]
  owner: boolean
  ownerId: string
}) {
  const t = useT()
  const [changed, setChanged] = useState<ProfileFeatureItem | null>()
  const saved = changed === undefined ? item : changed ?? undefined
  const [editing, setEditing] = useState(false)
  const [value, setValue] = useState("")
  const [pending, setPending] = useState(false)
  const available = saved && !options.some(option => keyFor(option) === keyFor(saved)) ? [saved, ...options] : options
  const title = (feature: ProfileFeatureItem) => feature.title || t("profile.featureMedia")
  if (!saved && !owner) return null

  const save = async () => {
    const next = available.find(option => keyFor(option) === value)
    setPending(true)
    try {
      const feature = next ? { kind: next.kind, id: next.id } : null
      const result = await updateProfile({ featured: feature }, ownerId)
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      if (result.mock) viewerActions.updateProfile({ featured: feature })
      setChanged(next ?? null)
      setEditing(false)
    } catch {
      toast.error(t("settings.profile.saveFailed"))
    } finally {
      setPending(false)
    }
  }

  return (
    <section className="mx-3 mt-3 rounded-xl bg-card px-3 py-2.5" aria-label={t("profile.featured")}>
      <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
        <Pin className="size-3.5" aria-hidden /> {t("profile.featured")}
        {owner && !editing && <Button size="sm" variant="ghost" className="ml-auto h-7" onClick={() => { setValue(saved ? keyFor(saved) : ""); setEditing(true) }}>{saved ? t("profile.featureChange") : t("profile.featureChoose")}</Button>}
      </div>
      {saved && (
        <Link href={saved.kind === "post" ? `/post/${saved.id}` : `/projects/${saved.id}`} className="mt-1 flex items-center gap-3 rounded-md py-1.5 text-sm font-medium hover:underline">
          <span className="min-w-0 flex-1 truncate">{title(saved)}</span><ArrowUpRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        </Link>
      )}
      {editing && (
        <form className="mt-2 flex flex-wrap gap-2" onSubmit={event => { event.preventDefault(); void save() }}>
          <select aria-label={t("profile.featureChoose")} value={value} disabled={pending} onChange={event => setValue(event.target.value)} className="min-w-0 flex-1 truncate rounded-md border bg-background px-2 text-sm">
            <option value="">{t("profile.featureNone")}</option>
            {available.map(option => (
              <option key={keyFor(option)} value={keyFor(option)}>{`${t(option.kind === "post" ? "profile.featurePost" : "profile.featureProject")} · ${title(option)}`}</option>
            ))}
          </select>
          <Button type="submit" size="sm" disabled={pending}>{t("common.save")}</Button>
          <Button type="button" variant="ghost" size="sm" disabled={pending} onClick={() => { setValue(saved ? keyFor(saved) : ""); setEditing(false) }}>{t("common.cancel")}</Button>
        </form>
      )}
    </section>
  )
}

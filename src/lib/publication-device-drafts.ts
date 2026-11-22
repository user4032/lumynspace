import { draftKey, readDeviceDraft, type DeviceDraft } from "./device-drafts"
import { validPostDraft, type PostDraft } from "./post-request"
import { BUILD_KINDS } from "./builders"

export const DRAFTS_PATH = "/projects/drafts"
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i
type Fields = Record<string, unknown>
export type PublicationDeviceDraft = { scope: string; title: string; kind: string; href: string; draft: DeviceDraft<unknown> }
export function postDraftContext(scope: string) {
  if (/^post:new:[a-f0-9-]{36}$/i.test(scope)) return { communityId: null, replyTo: null, quoteId: null }
  const [prefix, community, reply, quote, extra] = scope.split(":")
  if (prefix !== "post" || extra !== undefined || community !== "home" && !uuid.test(community ?? "") || reply === undefined || quote === undefined || reply && !uuid.test(reply) || quote && !uuid.test(quote)) return null
  return { communityId: community === "home" ? null : community, replyTo: reply || null, quoteId: quote || null }
}
function projectDraft(value: unknown): value is Fields {
  return !!value && typeof value === "object" && ["title", "description", "demo_url", "repository_url"].every(key => typeof (value as Fields)[key] === "string")
}
function updateDraft(value: unknown): value is Fields {
  const row = value as Fields | null
  return !!row && typeof row.content === "string" && typeof row.question === "string" && typeof row.kind === "string" && Object.hasOwn(BUILD_KINDS, row.kind)
}
export function publicationDeviceDrafts(storage: Storage, owner: string): PublicationDeviceDraft[] {
  if (!owner) return []
  const result: PublicationDeviceDraft[] = [], prefix = draftKey(owner, "")
  try {
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i)
      if (!key?.startsWith(prefix)) continue
      let scope: string
      try { scope = decodeURIComponent(key.slice(prefix.length)) } catch { continue }
      if (scope.startsWith("post:")) {
        const stored = scope.match(/^post:stored:([a-f0-9-]{36})$/i)
        if (!stored && !postDraftContext(scope)) continue
        const draft = readDeviceDraft<PostDraft>(storage, owner, scope, validPostDraft)
        if (draft) result.push({ scope, draft, title: draft.value.text || (draft.value.image ? "Допис із медіа" : draft.value.code ? "Допис із кодом" : "Опитування"), kind: stored ? "Незбережені зміни" : "Допис", href: stored ? `${DRAFTS_PATH}/${stored[1]}` : `${DRAFTS_PATH}/local?scope=${encodeURIComponent(scope)}` })
      } else if (scope.startsWith("project:")) {
        const id = scope.slice(8)
        if (id !== "new" && !uuid.test(id)) continue
        const draft = readDeviceDraft(storage, owner, scope, projectDraft)
        if (draft) result.push({ scope, draft, title: String(draft.value.title || "Новий проєкт"), kind: "Проєкт", href: id === "new" ? "/projects/new" : `/projects/${id}?edit=1#project-editor` })
      } else if (scope.startsWith("project-update:")) {
        const id = scope.slice(15)
        if (!uuid.test(id)) continue
        const draft = readDeviceDraft(storage, owner, scope, updateDraft)
        if (draft) result.push({ scope, draft, title: String(draft.value.content || draft.value.question || "Оновлення проєкту"), kind: "Оновлення проєкту", href: `/projects/${id}#project-update` })
      }
    }
  } catch { return result }
  return result.sort((a, b) => b.draft.savedAt - a.draft.savedAt)
}

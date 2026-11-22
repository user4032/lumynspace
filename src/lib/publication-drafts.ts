import { validPostDraft, type PostDraft } from "./post-request"
export type PublicationDraft = { id: string; author_id: string; value: PostDraft; status: "draft" | "scheduled" | "published" | "failed"; publish_at: string | null; timezone: string; revision: number; post_id: string | null; error_code: string | null; updated_at: string }
export function publicationError(code?: string | null) {
  const errors: Record<string,string> = { draft_conflict:"Чернетку вже змінено на іншому пристрої. Оновіть сторінку перед збереженням", already_published:"Цей допис уже опубліковано", worker_unavailable:"Планування тимчасово недоступне. Чернетка залишилася у формі", invalid_schedule:"Виберіть час від 2 хвилин до 90 днів від поточного моменту", draft_limit:"Збережено вже 100 чернеток. Приберіть зайві", media_unavailable:"Медіафайл недоступний. Додайте його ще раз", permission_changed:"Доступ змінився. Перевірте налаштування й заплануйте допис повторно", invalid_poll:"Для опитування потрібні щонайменше два варіанти", empty_post:"Допис порожній", rate_limit_exceeded:"Забагато публікацій. Спробуємо ще раз пізніше", publication_failed:"Не вдалося опублікувати. Відкрийте чернетку та перевірте її", publication_conflict:"Цей ідентифікатор уже використаний. Відкрийте чернетку повторно", invalid_draft:"Перевірте текст, аудиторію та вкладення" }
  return errors[code ?? ""] ?? "Не вдалося зберегти. Перевірте з’єднання та повторіть"
}
export function validPublicationDraft(value: unknown): value is PublicationDraft {
  const row=value as PublicationDraft | null
  return !!row && typeof row.id === "string" && typeof row.author_id === "string" && validPostDraft(row.value) && Number.isInteger(row.revision) && ["draft","scheduled","published","failed"].includes(row.status)
}
export function validSchedule(iso: string, now = Date.now()) { const at=Date.parse(iso); return Number.isFinite(at) && at>=now+120000 && at<=now+90*86400000 }

"use server"

import { revalidatePath } from "next/cache"
import { requireAdmin } from "@/lib/admin"
import { UPDATE_ID, updateCategories, type UpdateArticle } from "@/lib/updates"

type Result = { ok: true; article: UpdateArticle } | { ok: false; error: string }
type Input = Pick<UpdateArticle, "title" | "summary" | "content" | "category" | "status">

function refreshUpdates(id: string) {
  revalidatePath("/updates")
  revalidatePath(`/updates/${id}`)
  revalidatePath("/admin/updates", "layout")
}

export async function saveUpdate(input: Input, id?: string, updatedAt?: string): Promise<Result> {
  const { supabase } = await requireAdmin()
  if (!input || typeof input.title !== "string" || typeof input.summary !== "string" || typeof input.content !== "string")
    return { ok: false, error: "Заповніть поля статті." }
  const title = input.title.trim()
  const summary = input.summary.trim()
  const content = input.content.trim()
  if (!title || title.length > 160) return { ok: false, error: "Заголовок має містити від 1 до 160 символів." }
  if (summary.length > 400 || content.length > 50000) return { ok: false, error: "Опис — до 400 символів, текст — до 50 000." }
  if (!Object.hasOwn(updateCategories, input.category) || !["draft", "published"].includes(input.status))
    return { ok: false, error: "Некоректна категорія або стан статті." }
  if (input.status === "published" && !content) return { ok: false, error: "Перед публікацією додайте текст статті." }
  if (id !== undefined && (!UPDATE_ID.test(id) || typeof updatedAt !== "string" || !Number.isFinite(Date.parse(updatedAt))))
    return { ok: false, error: "Оновіть сторінку й спробуйте ще раз." }
  const values = { title, summary, content, category: input.category, status: input.status }
  const { data, error } = id
    ? await supabase.from("updates").update(values).eq("id", id).eq("updated_at", updatedAt!).select().maybeSingle()
    : await supabase.from("updates").insert(values).select().single()
  if (error) return { ok: false, error: "Не вдалося зберегти статтю. Перевірте підключення та міграцію 0029_updates.sql." }
  if (!data) return { ok: false, error: "Інший адміністратор уже змінив або видалив статтю. Скопіюйте свій текст і перезавантажте сторінку." }
  refreshUpdates(data.id)
  return { ok: true, article: data }
}

export async function deleteUpdate(id: string, updatedAt: string): Promise<{ ok: boolean; error?: string }> {
  const { supabase } = await requireAdmin()
  if (!UPDATE_ID.test(id) || typeof updatedAt !== "string") return { ok: false, error: "Некоректна стаття." }
  const { data, error } = await supabase.from("updates").delete().eq("id", id).eq("updated_at", updatedAt).select("id").maybeSingle()
  if (error) return { ok: false, error: "Не вдалося видалити статтю. Спробуйте ще раз." }
  if (!data) return { ok: false, error: "Статтю вже змінено або видалено. Оновіть сторінку." }
  refreshUpdates(id)
  return { ok: true }
}

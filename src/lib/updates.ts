import { articlePlainText } from "./article-markdown"

export const updateCategories = {
  feature: "Нова можливість",
  improvement: "Покращення",
  fix: "Виправлення",
  announcement: "Оголошення",
} as const

export type UpdateCategory = keyof typeof updateCategories
export type UpdateStatus = "draft" | "published"

export type UpdateArticle = {
  id: string
  author_id: string | null
  title: string
  summary: string
  content: string
  category: UpdateCategory
  status: UpdateStatus
  published_at: string | null
  created_at: string
  updated_at: string
}

export const UPDATE_PAGE_SIZE = 12
export const UPDATE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function updatePage(value: string | string[] | undefined) {
  const page = typeof value === "string" ? Number(value) : 1
  return Number.isSafeInteger(page) && page > 0 ? Math.min(page, 10000) : 1
}

export function updateDate(value: string) {
  return new Intl.DateTimeFormat("uk-UA", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Kyiv" }).format(new Date(value))
}

export function updateExcerpt(article: Pick<UpdateArticle, "summary" | "content">) {
  return articlePlainText(article.summary || article.content).slice(0, 220)
}

export type PostTemplate = { id: string; name: string; body: string }
export const POST_TEMPLATES: PostTemplate[] = [
  { id: "progress", name: "Прогрес", body: "Що вже працює\n{text}\n\nЩо змінилося\n\nНаступний крок\n" },
  { id: "help", name: "Запитання", body: "Хочу розібратися\n{text}\n\nЩо вже спробував(-ла)\n\nДе застряг(-ла)\n" },
  { id: "testing", name: "Пошук тестувальників", body: "Що тестуємо\n{text}\n\nЯк спробувати\n\nЯкий відгук потрібен\n\nКуди написати\n" },
  { id: "release", name: "Реліз", body: "Що випустили\n{text}\n\nЩо нового\n\nПосилання\n\nЩо далі\n" },
]
export function readPostTemplates(value: string | null): PostTemplate[] {
  try { const rows: unknown = JSON.parse(value ?? "[]"); return Array.isArray(rows) ? rows.filter((row): row is PostTemplate => !!row && typeof row.id === "string" && typeof row.name === "string" && row.name.trim().length > 0 && row.name.length <= 60 && typeof row.body === "string" && row.body.length <= 2000).slice(0, 8) : [] } catch { return [] }
}
export function applyPostTemplate(body: string, text: string) {
  const next = body.includes("{text}") ? body.replace("{text}", () => text.trim()) : [body, text.trim()].filter(Boolean).join("\n\n")
  if (next.length > 2000) throw new Error("Шаблон разом із текстом має вміститися у 2000 символів")
  return next
}

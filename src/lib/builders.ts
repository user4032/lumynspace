export const BUILD_KINDS = {
  progress: "Показую прогрес",
  help: "Потрібна допомога",
  testing: "Шукаю тестувальників",
  release: "Реліз",
} as const
export type BuildKind = keyof typeof BUILD_KINDS
export type BuilderProject = { id:string;owner_id:string;title:string;description:string;demo_url:string;repository_url:string;created_at:string;updated_at:string }

export function projectInput(value: { title:string;description:string;demo_url:string;repository_url:string }) {
  if (!value || ![value.title,value.description,value.demo_url,value.repository_url].every(field=>typeof field==="string")) throw new Error("Перевірте поля проєкту")
  const result = { title:value.title.trim(),description:value.description.trim(),demo_url:value.demo_url.trim(),repository_url:value.repository_url.trim() }
  if (!result.title || result.title.length>100 || result.description.length>3000) throw new Error("Назва — до 100 символів, опис — до 3000")
  for (const link of [result.demo_url,result.repository_url]) {
    if (!link) continue
    let url: URL
    try { url = new URL(link) } catch { throw new Error("Вкажіть повне посилання https://…") }
    if (!["https:","http:"].includes(url.protocol) || url.username || url.password || link.length>500) throw new Error("Дозволені лише посилання http:// або https:// без паролів")
  }
  return result
}

export function formatBuilderPost(text: string, kind: BuildKind) {
  const headings = Object.values(BUILD_KINDS)
  const current = headings.some(heading => text.startsWith(heading+"\n\n")) ? text.slice(text.indexOf("\n\n")+2) : text
  return `${BUILD_KINDS[kind]}\n\n${current}`
}

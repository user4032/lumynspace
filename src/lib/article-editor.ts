export type TextEdit = { text: string; start: number; end: number }
export type InlineFormat = "bold" | "italic" | "underline" | "strike" | "spoiler" | "code"
export type LineFormat = "heading" | "subheading" | "quote" | "bullet" | "ordered" | "checklist"
export type TableAlignment = "left" | "center" | "right"
export type ArticleTable = { headers: string[]; rows: string[][]; align: TableAlignment[] }
export const MAX_ARTICLE_LENGTH = 50000

export function articleImageMarkdown(url: string, description: string) {
  const parsed = new URL(url, "https://lumyn.space")
  if (!["http:", "https:"].includes(parsed.protocol) || parsed.username || parsed.password || url.startsWith("//")) throw new Error("Некоректна адреса фото")
  const source = (url.startsWith("/") ? url : parsed.href).replace(/[\s()<>]/g, char => char === "(" ? "%28" : char === ")" ? "%29" : encodeURIComponent(char))
  const alt = description.replace(/[\r\n]+/g, " ").slice(0, 200).replace(/([\\\[\]])/g, "\\$1") || "Фото"
  return `![${alt}](${source})`
}
export const MAX_TABLE_COLUMNS = 8
export const MAX_TABLE_ROWS = 20

export function formatInline(text: string, start: number, end: number, kind: InlineFormat): TextEdit {
  const selected = text.slice(start, end)
  const markers = { bold: "**", italic: "_", underline: "++", strike: "~~", spoiler: "||", code: "`" }
  let marker = markers[kind]
  if (kind === "code") marker = "`".repeat(Math.max(1, ...Array.from(selected.matchAll(/`+/g), (m) => m[0].length + 1)))
  if (selected.startsWith(marker) && selected.endsWith(marker) && selected.length > marker.length * 2) {
    const inner = selected.slice(marker.length, -marker.length)
    return { text: text.slice(0, start) + inner + text.slice(end), start, end: start + inner.length }
  }
  if (start >= marker.length && text.slice(start - marker.length, start) === marker && text.slice(end, end + marker.length) === marker)
    return { text: text.slice(0, start - marker.length) + selected + text.slice(end + marker.length), start: start - marker.length, end: end - marker.length }
  const value = selected || (kind === "spoiler" ? "прихований текст" : kind === "code" ? "код" : "текст")
  return { text: text.slice(0, start) + marker + value + marker + text.slice(end), start: start + marker.length, end: start + marker.length + value.length }
}

export function formatLines(text: string, start: number, end: number, kind: LineFormat): TextEdit {
  const from = start === 0 ? 0 : text.lastIndexOf("\n", start - 1) + 1
  const selectedEnd = end > start && text[end - 1] === "\n" ? end - 1 : end
  const nextLine = text.indexOf("\n", selectedEnd)
  const to = nextLine < 0 ? text.length : nextLine
  const lines = text.slice(from, to).split("\n")
  const patterns = { heading: /^##\s+/, subheading: /^###\s+/, quote: /^>\s?/, bullet: /^[-*+]\s+/, ordered: /^\d+[.)]\s+/, checklist: /^- \[[ xX]\]\s+/ }
  const prefixes = { heading: "## ", subheading: "### ", quote: "> ", bullet: "- ", ordered: "", checklist: "- [ ] " }
  const remove = lines.every((line) => !line.trim() || patterns[kind].test(line))
  const replacement = lines.map((line, i) => remove ? line.replace(patterns[kind], "") : (kind === "ordered" ? `${i + 1}. ` : prefixes[kind]) + (line || (kind === "heading" || kind === "subheading" ? "Заголовок розділу" : "Текст"))).join("\n")
  return { text: text.slice(0, from) + replacement + text.slice(to), start: from, end: from + replacement.length }
}

export function insertArticleBlock(text: string, start: number, end: number, block: string): TextEdit {
  const before = text.slice(0, start)
  const after = text.slice(end)
  const lead = !before || before.endsWith("\n\n") ? "" : before.endsWith("\n") ? "\n" : "\n\n"
  const tail = after.startsWith("\n\n") ? "" : after.startsWith("\n") ? "\n" : "\n\n"
  const value = lead + block + tail
  return { text: before + value + after, start: before.length + value.length, end: before.length + value.length }
}

function cell(value: string) { return value.replace(/\\/g, "\\\\").replace(/\|/g, "\\|").replace(/\r?\n/g, " ").trim() }
export function serializeArticleTable(table: ArticleTable) {
  const line = (values: string[]) => `| ${values.map(cell).join(" | ")} |`
  const separators = table.headers.map((_, i) => table.align[i] === "center" ? ":---:" : table.align[i] === "right" ? "---:" : ":---")
  return [line(table.headers), line(separators), ...table.rows.map((row) => line(table.headers.map((_, i) => row[i] ?? "")))].join("\n")
}

export function splitTableRow(line: string) {
  const cells: string[] = []
  let value = ""
  const raw = line.trim().replace(/^\|/, "").replace(/\|$/, "")
  for (let i = 0; i < raw.length; i++) {
    if (raw[i] === "\\" && (raw[i + 1] === "|" || raw[i + 1] === "\\")) { value += raw[++i]; continue }
    if (raw[i] === "|") { cells.push(value.trim()); value = "" } else value += raw[i]
  }
  cells.push(value.trim())
  return cells
}

export function parseArticleTable(markdown: string): ArticleTable | null {
  const lines = markdown.trim().split(/\r?\n/)
  if (lines.length < 2 || !lines[0].includes("|")) return null
  const headers = splitTableRow(lines[0])
  const separators = splitTableRow(lines[1])
  if (headers.length > MAX_TABLE_COLUMNS || headers.length !== separators.length || !separators.every((s) => /^:?-{3,}:?$/.test(s))) return null
  const rows = lines.slice(2).map(splitTableRow)
  if (rows.length > MAX_TABLE_ROWS) return null
  return { headers, align: separators.map((s) => s.startsWith(":") && s.endsWith(":") ? "center" : s.endsWith(":") ? "right" : "left"), rows: rows.map((row) => headers.map((_, i) => row[i] ?? "")) }
}

export function tableAtSelection(text: string, start: number, end: number) {
  const fromLine = start === 0 ? 0 : text.lastIndexOf("\n", start - 1) + 1
  const lineEnd = text.indexOf("\n", start)
  if (!text.slice(fromLine, lineEnd < 0 ? text.length : lineEnd).trim().startsWith("|")) return null
  let from = fromLine
  while (from > 0) {
    const prev = text.lastIndexOf("\n", from - 2) + 1
    if (!text.slice(prev, from - 1).trim().startsWith("|")) break
    from = prev
  }
  let to = text.indexOf("\n", end)
  if (to < 0) to = text.length
  while (to < text.length) {
    const next = text.indexOf("\n", to + 1)
    const limit = next < 0 ? text.length : next
    if (!text.slice(to + 1, limit).trim().startsWith("|")) break
    to = limit
  }
  const table = parseArticleTable(text.slice(from, to))
  return table ? { table, start: from, end: to } : null
}

export function importTableTsv(value: string): ArticleTable | null {
  const lines = value.trim().split(/\r?\n/).map((line) => line.split("\t"))
  const width = Math.max(...lines.map((row) => row.length))
  if (lines.length < 2 || width < 2 || width > MAX_TABLE_COLUMNS || lines.length > MAX_TABLE_ROWS + 1) return null
  const normalize = (row: string[]) => Array.from({ length: width }, (_, i) => row[i] ?? "")
  return { headers: normalize(lines[0]), rows: lines.slice(1).map(normalize), align: Array(width).fill("left") }
}

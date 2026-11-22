import assert from "node:assert/strict"
import test from "node:test"
import { renderToStaticMarkup } from "react-dom/server"
import { ArticleBody } from "../src/components/updates/article-body"
import { articlePlainText } from "../src/lib/article-markdown"
import { articleImageMarkdown, formatInline, formatLines, importTableTsv, insertArticleBlock, parseArticleTable, serializeArticleTable, tableAtSelection, type ArticleTable } from "../src/lib/article-editor"

const render = (content: string) => renderToStaticMarkup(<ArticleBody content={content} />)

test("article photos render inline, escape descriptions and reject executable image addresses", () => {
  const source = articleImageMarkdown("https://lumyn.space/updates/media/photo(1).png", "Фото ](javascript:bad) [перевірка]")
  const html = render(source)
  assert.match(html, /<img /)
  assert.match(html, /src="https:\/\/lumyn.space\/updates\/media\/photo%281%29.png"/)
  assert.doesNotMatch(html, /href="javascript:/)
  assert.throws(() => articleImageMarkdown("javascript:alert(1)", "bad"))
  assert.doesNotMatch(render("![bad](data:text/html,payload) ![bad](javascript:bad)"), /<img /)
})

test("Telegram-style inline formatting can nest with normal Markdown", () => {
  const html = render("**жирний** _курсив_ ++підкреслений++ ~~закреслений~~ ||**секрет** та _курсив_||")
  for (const tag of ["strong", "em", "u", "del"]) assert.match(html, new RegExp(`<${tag}[ >]`))
  assert.match(html, /aria-label="Показати спойлер"/)
  assert.match(html, /aria-hidden="true" inert=""/)
  assert.match(html, /<strong[^>]*>секрет<\/strong>/)
})

test("escapes, entities and code do not unexpectedly create spoilers", () => {
  assert.doesNotMatch(render("\\|\\|літерал\\|\\| та &#124;&#124;символи&#124;&#124;"), /Показати спойлер/)
  const html = render("`||видимий код||`\n\n```ts\nconst text = '||код||'\n```")
  assert.doesNotMatch(html, /Показати спойлер/)
  assert.match(html, /const text/)
  assert.match(html, /Скопіювати код/)
  assert.match(render("&amp; ||секрет||, \\|\\|літерал\\|\\|, ||ще секрет||").match(/Показати спойлер/g)?.length?.toString() ?? "", /^2$/)
  assert.doesNotMatch(render("незакритий ||спойлер"), /Показати спойлер/)
})

test("headings, quotes, nested lists, checklists, links and line breaks", () => {
  const html = render("## Розділ\n\n> Цитата\n\n1. Перший\n2. Другий\n   - Вкладений\n\n- [x] Готово\n- [ ] У роботі\n\n[Докладніше](https://lumyn.space/updates)\nНовий рядок\n\n---")
  for (const tag of ["h2", "blockquote", "ol", "ul", "input", "a", "br", "hr"]) assert.match(html, new RegExp(`<${tag}[ >/]`))
  assert.match(html, /rel="noopener noreferrer"/)
})

test("HTML and unsafe URLs cannot execute through formatting", () => {
  const html = render('<script>alert(1)</script>\n\n<img src=x onerror=alert(1)>\n\n[bad](javascript:alert%281%29) [bad](data:text/html,hello) [safe](https://example.com)')
  assert.doesNotMatch(html, /<script|<img|href="javascript:|href="data:/)
  assert.match(html, /&lt;script&gt;/)
  assert.match(html, /href="https:\/\/example.com"/)
})

const table: ArticleTable = {
  headers: ["**Можливість**", "Стан", "Значення"], align: ["left", "center", "right"],
  rows: [["a | b", "Готово", "10"], ["шлях \\ test", "_Курсив_", "20"]],
}

test("table builder round trips pipes, backslashes, formatting and column alignment", () => {
  const markdown = serializeArticleTable(table)
  assert.deepEqual(parseArticleTable(markdown), table)
  const html = render(markdown)
  assert.match(html, /<table/)
  assert.match(html, /<strong[^>]*>Можливість<\/strong>/)
  assert.match(html, /scope="col"/)
  assert.match(html, /text-align:center/)
  assert.match(html, /text-align:right/)
  assert.match(html, /a \| b/)
  assert.match(html, /overflow-x-auto/)
})

test("spoilers inside generated table cells stay hidden", () => {
  const markdown = serializeArticleTable({ headers: ["Стан"], align: ["left"], rows: [["||Секрет||"]] })
  assert.match(render(markdown), /Показати спойлер/)
})

test("the selected table can be edited without swallowing nearby paragraphs", () => {
  const markdown = serializeArticleTable(table)
  const text = `Перед таблицею\n\n${markdown}\n\nПісля таблиці`
  const cursor = text.indexOf("Готово")
  const found = tableAtSelection(text, cursor, cursor)
  assert.ok(found)
  assert.deepEqual(found.table, table)
  assert.equal(text.slice(found.start, found.end), markdown)
  assert.equal(tableAtSelection(text, text.length, text.length), null)
  assert.equal(tableAtSelection(text, 0, 0), null)
})

test("Excel TSV import preserves empty cells and enforces table bounds", () => {
  assert.deepEqual(importTableTsv("Назва\tСтан\r\nПошук\tГотово\r\nПрофіль\t"), { headers: ["Назва", "Стан"], rows: [["Пошук", "Готово"], ["Профіль", ""]], align: ["left", "left"] })
  assert.equal(importTableTsv("одна колонка\nдва рядки"), null)
  assert.equal(importTableTsv(Array.from({ length: 23 }, () => "а\tб").join("\n")), null)
})

test("selection formatting toggles and multiline formatting respects line boundaries", () => {
  const bold = formatInline("до текст після", 3, 8, "bold")
  assert.equal(bold.text, "до **текст** після")
  assert.equal(formatInline(bold.text, bold.start, bold.end, "bold").text, "до текст після")
  assert.equal(formatLines("один\nдва\nтри", 0, 8, "bullet").text, "- один\n- два\nтри")
  assert.equal(formatLines("один\nдва", 0, 8, "ordered").text, "1. один\n2. два")
  assert.equal(formatLines("## Назва", 3, 8, "heading").text, "Назва")
  const inserted = insertArticleBlock("До\n\nПісля", 4, 4, "---")
  assert.equal(inserted.text, "До\n\n---\n\nПісля")
})

test("card and OpenGraph excerpts never reveal spoiler contents", () => {
  const text = articlePlainText("## **Новини**\n\n||таємниця|| та [деталі](https://example.com)")
  assert.doesNotMatch(text, /таємниця|\*\*|https:\/\//)
  assert.match(text, /прихований текст/)
  assert.match(text, /Новини/)
  assert.doesNotMatch(articlePlainText(serializeArticleTable({ headers: ["Новини"], rows: [["||таємниця||"]], align: ["left"] })), /таємниця/)
})

test("many inline delimiters do not overflow or stall the renderer", () => {
  const html = render("||a|| **b** ++c++ ".repeat(1000))
  assert.equal(html.match(/Показати спойлер/g)?.length, 1000)
})

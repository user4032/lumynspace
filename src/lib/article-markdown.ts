import { decodeString } from "micromark-util-decode-string"
import type { Root } from "mdast"

type SyntaxNode = {
  type: string
  value?: string
  children?: SyntaxNode[]
  position?: { start: { offset?: number }; end: { offset?: number } }
  data?: { hName: string }
}
type Token = { marker: "||" | "++" } | { node: SyntaxNode }

/** Formatting across Markdown nodes; escaped delimiters and code remain literal. */
export function remarkArticleFormatting() {
  return (tree: Root, file: { value: unknown }) => {
    const source = String(file.value)
    function tokenize(node: SyntaxNode, inTable: boolean): Token[] {
      if (node.type !== "text" || !node.value) return [{ node }]
      const value = node.value
      const start = node.position?.start.offset
      const end = node.position?.end.offset
      const raw = start === undefined || end === undefined ? value : source.slice(start, end)
      const tokens: Token[] = []
      let cursor = 0
      let rawCursor = 0
      let decodedCursor = 0
      for (const match of raw.matchAll(inTable ? /\\?\|\\?\||\+\+/g : /\|\||\+\+/g)) {
        let slashes = 0
        for (let i = match.index - 1; i >= 0 && raw[i] === "\\"; i--) slashes++
        if (slashes % 2) continue
        const marker = match[0].replace(/\\\|/g, "|") as "||" | "++"
        const offset = decodedCursor + decodeString(raw.slice(rawCursor, match.index)).length
        if (value.slice(offset, offset + 2) !== marker) continue
        if (offset > cursor) tokens.push({ node: { type: "text", value: value.slice(cursor, offset) } })
        tokens.push({ marker })
        cursor = offset + 2
        decodedCursor = cursor
        rawCursor = match.index + match[0].length
      }
      if (cursor < value.length) tokens.push({ node: { type: "text", value: value.slice(cursor) } })
      return tokens
    }
    function fold(tokens: Token[], depth = 0): SyntaxNode[] {
      const result: SyntaxNode[] = []
      for (let i = 0; i < tokens.length; i++) {
        const token = tokens[i]
        if ("node" in token) { result.push(token.node); continue }
        let close = -1
        for (let j = i + 1; j < tokens.length; j++) {
          const next = tokens[j]
          if ("marker" in next && next.marker === token.marker) { close = j; break }
        }
        if (close < 0 || close === i + 1 || depth >= 24) { result.push({ type: "text", value: token.marker }); continue }
        result.push({ type: token.marker === "||" ? "articleSpoiler" : "articleUnderline", data: { hName: token.marker === "||" ? "mark" : "u" }, children: fold(tokens.slice(i + 1, close), depth + 1) })
        i = close
      }
      return result
    }
    function walk(node: SyntaxNode, depth = 0, inTable = false) {
      if (!node.children || depth > 64) return
      const table = inTable || node.type === "tableCell"
      for (const child of node.children) walk(child, depth + 1, table)
      node.children = fold(node.children.flatMap((child) => tokenize(child, table)))
    }
    walk(tree as unknown as SyntaxNode)
  }
}

/** Keep spoiler contents out of cards and shared-link metadata. */
export function articlePlainText(content: string) {
  return content.replace(/\\?\|\\?\|[\s\S]*?\\?\|\\?\|/g, "[прихований текст]")
    .replace(/```[^\n]*\n([\s\S]*?)```/g, "$1")
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/^\s*\|?[\s:|-]+\|?\s*$/gm, " ")
    .replace(/^\s{0,3}(?:#{1,6}\s+|>\s?|[-*+]\s+|\d+[.)]\s+)/gm, "")
    .replace(/[*_~`]|\+\+|\|/g, "").replace(/\s+/g, " ").trim()
}

/** Preserve offsets while excluding hidden/literal URLs from automatic embeds. */
export function textForEmbeds(content:string){
  return content.replace(/(?<!`)(`+)[^]*?\1(?!`)/g,match=>" ".repeat(match.length))
    .replace(/\|\|[^]*?\|\|/g,match=>" ".repeat(match.length))
}

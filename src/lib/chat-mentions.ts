export function mentionAt(text: string, caret: number) {
  const match = /(?:^|\s)@([\p{L}\p{N}_.-]{0,40})$/u.exec(text.slice(0, caret))
  return match ? { start: caret - match[1].length - 1, end: caret, query: match[1].toLocaleLowerCase() } : null
}

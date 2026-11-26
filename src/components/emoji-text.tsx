/* eslint-disable @next/next/no-img-element -- ImageResponse renders this component with Satori. */
import type { CSSProperties, ReactNode } from "react"

const TWEMOJI = "https://cdn.jsdelivr.net/gh/jdecked/twemoji@16.0.1/assets/svg/"
const EMOJI = /(?:\p{Extended_Pictographic}|\p{Regional_Indicator}|[#*0-9]\uFE0F?\u20E3)/u

type Segmenter = new (locales?: string, options?: { granularity?: "grapheme" }) => {
  segment(value: string): Iterable<{ segment: string }>
}

function graphemes(text: string) {
  const IntlSegmenter = (Intl as unknown as { Segmenter?: Segmenter }).Segmenter
  return IntlSegmenter
    ? [...new IntlSegmenter(undefined, { granularity: "grapheme" }).segment(text)].map((part) => part.segment)
    : Array.from(text)
}

function emojiCode(grapheme: string) {
  return [...grapheme]
    .filter((char) => char !== "\uFE0F")
    .map((char) => char.codePointAt(0)!.toString(16))
    .join("-")
}

export function EmojiText({ text, size = 38, style }: { text: string; size?: number; style?: CSSProperties }) {
  const nodes: ReactNode[] = []
  let buffer = ""
  const flush = () => {
    if (buffer) {
      nodes.push(<span key={`text-${nodes.length}`}>{buffer}</span>)
      buffer = ""
    }
  }

  for (const part of graphemes(text)) {
    if (EMOJI.test(part)) {
      flush()
      nodes.push(
        <img
          key={`emoji-${nodes.length}`}
          src={`${TWEMOJI}${emojiCode(part)}.svg`}
          alt=""
          width={size}
          height={size}
          style={{ width: size, height: size, objectFit: "contain" }}
        />,
      )
    } else {
      buffer += part
    }
  }
  flush()

  return <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", ...style }}>{nodes}</span>
}

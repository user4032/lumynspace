import { isValidElement, type ReactNode } from "react"
import Image from "next/image"
import Markdown, { defaultUrlTransform, type Components } from "react-markdown"
import remarkGfm from "remark-gfm"
import remarkBreaks from "remark-breaks"
import { remarkArticleFormatting } from "@/lib/article-markdown"
import { ArticleSpoiler } from "./article-spoiler"
import { ArticleCode } from "./article-code"
import { Hint } from "@/components/ui/tooltip"

const components: Components = {
  h1: ({ children }) => <h2 className="mt-8 mb-3 text-2xl font-semibold tracking-tight first:mt-0">{children}</h2>,
  h2: ({ children }) => <h2 className="mt-8 mb-3 text-xl font-semibold tracking-tight first:mt-0">{children}</h2>,
  h3: ({ children }) => <h3 className="mt-6 mb-2 text-lg font-semibold">{children}</h3>,
  h4: ({ children }) => <h4 className="mt-5 mb-2 font-semibold">{children}</h4>,
  p: ({ children }) => <p className="my-4 first:mt-0 last:mb-0">{children}</p>,
  strong: ({ children }) => <strong className="font-semibold">{children}</strong>,
  em: ({ children }) => <em className="italic">{children}</em>,
  u: ({ children }) => <u className="decoration-foreground/60 underline-offset-4">{children}</u>,
  del: ({ children }) => <del className="text-muted-foreground decoration-muted-foreground/70">{children}</del>,
  mark: ({ children }) => <ArticleSpoiler>{children}</ArticleSpoiler>,
  a: ({ href, children, title }) => href ? <Hint content={title}><a href={href} target={href.startsWith("#") || href.startsWith("/") ? undefined : "_blank"} rel="noopener noreferrer" className="text-brand underline decoration-brand/40 underline-offset-4 hover:decoration-brand">{children}</a></Hint> : <span>{children}</span>,
  img: ({ src, alt }) => typeof src === "string" && /^(?:https?:\/\/|\/(?!\/))/i.test(src) ? <a href={src} target="_blank" rel="noopener noreferrer" className="my-5 block overflow-hidden rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring"><Image src={src} alt={alt || "Фото до оновлення"} width={1600} height={1000} unoptimized loading="lazy" referrerPolicy="no-referrer" className="h-auto max-h-[900px] w-full object-contain" /></a> : <span>{alt}</span>,
  blockquote: ({ children }) => <blockquote className="my-5 rounded-r-xl border-l-[3px] border-brand bg-brand/5 px-4 py-1 text-muted-foreground [&_p]:my-2">{children}</blockquote>,
  ul: ({ children, className }) => <ul className={`my-4 list-disc space-y-1.5 pl-6 marker:text-muted-foreground ${className ?? ""}`}>{children}</ul>,
  ol: ({ children, start }) => <ol start={start} className="my-4 list-decimal space-y-1.5 pl-6 marker:font-medium marker:text-muted-foreground">{children}</ol>,
  li: ({ children, className }) => <li className={`${className?.includes("task-list-item") ? "list-none -ml-5" : ""} [&_p]:my-1 [&_ul]:my-2 [&_ol]:my-2`}>{children}</li>,
  input: ({ checked }) => <input type="checkbox" checked={checked} disabled aria-label={checked ? "Виконано" : "Не виконано"} className="mr-2 accent-brand" />,
  hr: () => <hr className="my-8 border-border" />,
  code: ({ children }) => <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[0.88em] text-foreground">{children}</code>,
  pre: ({ children }) => {
    if (!isValidElement<{ children?: ReactNode; className?: string }>(children)) return <pre>{children}</pre>
    return <ArticleCode code={String(children.props.children ?? "").replace(/\n$/, "")} language={/language-([\w+-]+)/.exec(children.props.className ?? "")?.[1]} />
  },
  table: ({ children }) => <div role="region" aria-label="Таблиця — можна прокручувати горизонтально" tabIndex={0} className="my-6 max-w-full overflow-x-auto rounded-xl border outline-none focus-visible:ring-2 focus-visible:ring-ring"><table className="w-full min-w-[360px] border-collapse text-sm leading-6">{children}</table></div>,
  thead: ({ children }) => <thead className="border-b bg-brand/8 text-foreground">{children}</thead>,
  th: ({ children, style }) => <th scope="col" style={style} className="border-r px-4 py-3 text-left font-semibold last:border-r-0">{children}</th>,
  tbody: ({ children }) => <tbody className="divide-y [&_tr:nth-child(even)]:bg-muted/35 [&_tr:hover]:bg-muted/55">{children}</tbody>,
  td: ({ children, style }) => <td style={style} className="min-w-28 border-r px-4 py-3 align-top text-left last:border-r-0">{children}</td>,
}

export function ArticleBody({ content }: { content: string }) {
  return <div className="min-w-0 text-[15px] leading-7 wrap-anywhere">
    <Markdown remarkPlugins={[[remarkGfm, { singleTilde: false }], remarkArticleFormatting, remarkBreaks]} components={components} urlTransform={(url) => /^(?:https?:|mailto:|tel:|\/|#)/i.test(url) ? defaultUrlTransform(url) : ""}>{content.replace(/\r\n?/g, "\n")}</Markdown>
  </div>
}

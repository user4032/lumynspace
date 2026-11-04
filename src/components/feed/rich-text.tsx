import Link from "next/link"
import Markdown,{defaultUrlTransform,type Components} from "react-markdown"
import remarkGfm from "remark-gfm"
import remarkBreaks from "remark-breaks"
import { remarkArticleFormatting } from "@/lib/article-markdown"
import { remarkPostLinks } from "@/lib/post-markdown"
import { ArticleSpoiler } from "@/components/updates/article-spoiler"

const components:Components={
  p:({children})=><span className="block">{children}</span>,
  strong:({children})=><strong className="font-semibold">{children}</strong>,
  em:({children})=><em>{children}</em>,
  u:({children})=><u className="underline-offset-4">{children}</u>,
  del:({children})=><del>{children}</del>,
  mark:({children})=><ArticleSpoiler>{children}</ArticleSpoiler>,
  code:({children})=><code className="rounded bg-muted px-1 py-0.5 font-mono text-[0.9em] whitespace-pre-wrap">{children}</code>,
  pre:({children})=><span className="my-2 block overflow-x-auto rounded-lg bg-muted p-3 whitespace-pre">{children}</span>,
  blockquote:({children})=><span className="my-2 block border-l-2 border-brand/60 pl-3 text-muted-foreground">{children}</span>,
  a:({href,children})=>!href ? <span>{children}</span> : href.startsWith("/") || href.startsWith("#")
    ? <Link href={href} className="text-brand hover:underline">{children}</Link>
    : <a href={href} target="_blank" rel="noreferrer noopener" className="text-brand hover:underline">{children}</a>,
}

/** Safe inline formatting; the output stays valid even inside a caption paragraph. */
export function RichText({text}:{text:string}){
  return <span className="whitespace-normal"><Markdown
    remarkPlugins={[[remarkGfm,{singleTilde:false}],remarkArticleFormatting,remarkPostLinks,remarkBreaks]}
    allowedElements={["p","strong","em","u","del","mark","a","br","code","pre","blockquote"]} unwrapDisallowed skipHtml components={components}
    urlTransform={url=>/^(?:https?:|mailto:|\/|#)/i.test(url) ? defaultUrlTransform(url) : ""}
  >{text.replace(/\r\n?/g,"\n")}</Markdown></span>
}

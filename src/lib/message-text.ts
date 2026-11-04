import {articlePlainText,textForEmbeds} from "./article-markdown"
import type {ChatAttachment} from "@/types"

/** Old messages stored standalone public image URLs instead of attachments. */
export const LEGACY_IMAGE_RE=/https:\/\/[^\s]+\/storage\/v1\/object\/public\/[^\s]+\.(?:png|jpe?g|webp|gif)(?:\?[^\s]*)?/gi

export function splitMessageText(content:string){
  const matches=[...textForEmbeds(content).matchAll(new RegExp(LEGACY_IMAGE_RE.source,LEGACY_IMAGE_RE.flags))].filter(match=>{
    const before=content[match.index-1],after=content[match.index+match[0].length]
    return (!before || /\s/.test(before)) && (!after || /\s/.test(after))
  })
  const images=matches.map(match=>match[0])
  let text=content
  for(const match of matches.reverse())text=text.slice(0,match.index)+text.slice(match.index+match[0].length)
  return {text:text.trim(),images}
}

export function messageTextSummary(content:string,attachments:ChatAttachment[]=[],storyLabel="Story"){
  const text=articlePlainText(splitMessageText(content).text)
  return attachments.some(item=>item.kind==="story" && item.story) ? text ? `${storyLabel} · ${text}` : storyLabel : text
}

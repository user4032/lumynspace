import type { Root } from "mdast"

type Node={type:string;value?:string;url?:string;children?:Node[]}
/** Link mentions/tags only in plain text, leaving URLs and code untouched. */
export function remarkPostLinks(){return (tree:Root)=>{
  function walk(node:Node){
    if(!node.children || ["link","linkReference","code","inlineCode"].includes(node.type))return
    node.children=node.children.flatMap(child=>{
      if(child.type!=="text" || !child.value){walk(child);return [child]}
      const text=child.value
      const parts:Node[]=[];let offset=0
      for(const match of text.matchAll(/(?<![\p{L}\p{N}_])(?:#[\p{L}\p{N}_]+|@[a-z0-9_.]{3,24})(?![a-z0-9_.])/giu)){
        const start=match.index!,token=match[0]
        if(start>offset)parts.push({type:"text",value:text.slice(offset,start)})
        parts.push({type:"link",url:token[0]==="#" ? `/hashtag/${encodeURIComponent(token.slice(1).toLowerCase())}` : `/${token.slice(1).toLowerCase()}`,children:[{type:"text",value:token}]})
        offset=start+token.length
      }
      if(offset<text.length)parts.push({type:"text",value:text.slice(offset)})
      return parts
    })
  }
  walk(tree as unknown as Node)
}}

import type { TextEdit } from "./article-editor"

export class TextHistory {
  current: TextEdit
  private undoList: TextEdit[]=[]
  private redoList: TextEdit[]=[]
  private typedAt=0
  constructor(text:string) { this.current={text,start:0,end:0} }
  get canUndo() { return this.undoList.length>0 }
  get canRedo() { return this.redoList.length>0 }
  move(start:number,end:number) {
    if (start!==this.current.start || end!==this.current.end) this.typedAt=0
    this.current={...this.current,start,end}
  }
  record(next:TextEdit,typing=false,now=Date.now()) {
    if(next.text===this.current.text) {this.current=next;return}
    if(!typing || !this.typedAt || now-this.typedAt>700) {
      this.undoList.push(this.current)
      if(this.undoList.length>200)this.undoList.shift()
    }
    this.redoList=[];this.current=next;this.typedAt=typing ? now : 0
  }
  undo() {const next=this.undoList.pop();if(!next)return null;this.redoList.push(this.current);this.current=next;this.typedAt=0;return next}
  redo() {const next=this.redoList.pop();if(!next)return null;this.undoList.push(this.current);this.current=next;this.typedAt=0;return next}
}

export function replaceSelection(text:string,start:number,end:number,replacement:string):TextEdit {
  return {text:text.slice(0,start)+replacement+text.slice(end),start:start+replacement.length,end:start+replacement.length}
}

export function clearTextFormatting(text:string,start:number,end:number):TextEdit {
  for(let i=0;i<8;i++){
    const marker=["**","__","++","~~","||","`","_"].find(marker=>start>=marker.length && text.slice(start-marker.length,start)===marker && text.slice(end,end+marker.length)===marker)
    if(!marker)break
    text=text.slice(0,start-marker.length)+text.slice(start,end)+text.slice(end+marker.length)
    start-=marker.length;end-=marker.length
  }
  let selected=text.slice(start,end)
  for(let i=0;i<8;i++) {
    const next=selected.replace(/(?<!\\)(\*\*|__|\+\+|~~|\|\||`|_)([^]*?)\1/g,"$2")
    if(next===selected)break
    selected=next
  }
  selected=selected.replace(/^> ?/gm,"").replace(/\[([^\]]+)\]\(https?:\/\/[^)]*\)/g,"$1")
  return {text:text.slice(0,start)+selected+text.slice(end),start,end:start+selected.length}
}

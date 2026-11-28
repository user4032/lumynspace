"use client"

import { forwardRef,useEffect,useImperativeHandle,useLayoutEffect,useRef,useState,type ComponentProps } from "react"
import { Bold,Italic,Underline,Strikethrough,EyeOff,Code,Quote,Link2,RemoveFormatting,Scissors,Copy,Clipboard,Undo2,Redo2,Type } from "lucide-react"
import { toast } from "sonner"
import { formatInline,formatLines,type InlineFormat,type TextEdit } from "@/lib/article-editor"
import { TextHistory,replaceSelection,clearTextFormatting } from "@/lib/text-editor"
import { ContextMenu,ContextMenuTrigger,ContextMenuContent,ContextMenuItem,ContextMenuSeparator,ContextMenuShortcut,ContextMenuSub,ContextMenuSubTrigger,ContextMenuSubContent } from "./ui/context-menu"
import { Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription,DialogFooter } from "./ui/dialog"
import { Button } from "./ui/button"
import { Input } from "./ui/input"
import { cn } from "@/lib/utils"

type Props=Omit<ComponentProps<"textarea">,"value"|"onChange"> & {value:string;onValueChange:(text:string)=>void;onInteractionChange?:(active:boolean)=>void;compact?:boolean}
const formats:{kind:InlineFormat;label:string;keys:string;icon:typeof Bold}[]=[
  {kind:"bold",label:"Жирний",keys:"Ctrl+B",icon:Bold},{kind:"italic",label:"Курсив",keys:"Ctrl+I",icon:Italic},
  {kind:"underline",label:"Підкреслений",keys:"Ctrl+U",icon:Underline},{kind:"strike",label:"Закреслений",keys:"Ctrl+Shift+X",icon:Strikethrough},
  {kind:"spoiler",label:"Спойлер",keys:"Ctrl+Shift+S",icon:EyeOff},{kind:"code",label:"Моноширинний",keys:"Ctrl+Shift+M",icon:Code},
]

export const PostTextEditor=forwardRef<HTMLTextAreaElement,Props>(function PostTextEditor({value,onValueChange,onInteractionChange,compact,maxLength=2000,disabled,readOnly,onKeyDown,onSelect,onContextMenu,onBeforeInput,...props},forwardedRef){
  const ref=useRef<HTMLTextAreaElement>(null)
  useImperativeHandle(forwardedRef,()=>ref.current!)
  const history=useRef<TextHistory|null>(null)
  if(history.current===null)history.current=new TextHistory(value)
  const selection=useRef({start:0,end:0})
  const pendingSelection=useRef<TextEdit|null>(null)
  const [menuOpen,setMenuOpen]=useState(false)
  const [mobile,setMobile]=useState(false)
  const [mobileFormatOpen,setMobileFormatOpen]=useState(false)
  const [menuState,setMenuState]=useState({selected:false,undo:false,redo:false})
  const [link,setLink]=useState<{label:string;url:string;source:string;start:number;end:number}|null>(null)
  const linkOpening=useRef(false)
  const [linkError,setLinkError]=useState("")
  const interactionActive=menuOpen || link!==null
  useEffect(()=>{
    if(typeof window.matchMedia!=="function")return
    const query=window.matchMedia("(max-width: 639px)")
    const update=()=>setMobile(query.matches)
    update();query.addEventListener("change",update)
    return()=>query.removeEventListener("change",update)
  },[])
  useEffect(()=>{onInteractionChange?.(interactionActive);return()=>onInteractionChange?.(false)},[interactionActive,onInteractionChange])
  useLayoutEffect(()=>{
    if(pendingSelection.current?.text===value && ref.current){
      const edit=pendingSelection.current
      selection.current={start:edit.start,end:edit.end}
      ref.current.focus();ref.current.setSelectionRange(edit.start,edit.end)
      pendingSelection.current=null
    }
    if(history.current!.current.text===value)return
    if(!value)history.current=new TextHistory("")
    else history.current!.record({text:value,start:ref.current?.selectionStart ?? 0,end:ref.current?.selectionEnd ?? 0})
  },[value])
  function remember(){if(ref.current){selection.current={start:ref.current.selectionStart,end:ref.current.selectionEnd};history.current!.move(selection.current.start,selection.current.end)}}
  function focus(){requestAnimationFrame(()=>{const element=ref.current;if(!element?.isConnected)return;element.focus();element.setSelectionRange(selection.current.start,selection.current.end)})}
  function editable(){return !disabled && !readOnly && !!ref.current?.isConnected && !ref.current.matches(":disabled")}
  function apply(edit:TextEdit,record=true){
    if(!editable())return
    if(edit.text.length>maxLength){toast.error(`Максимум ${maxLength} символів — текст не змінено`);return}
    if(record)history.current!.record(edit)
    selection.current={start:edit.start,end:edit.end};pendingSelection.current=edit;onValueChange(edit.text);focus()
  }
  function inline(kind:InlineFormat){const {start,end}=selection.current;apply(formatInline(history.current!.current.text,start,end,kind))}
  function undo(){const next=history.current!.undo();if(next)apply(next,false)}
  function redo(){const next=history.current!.redo();if(next)apply(next,false)}
  async function copy(cut=false){
    const source=history.current!.current.text
    const {start,end}=selection.current
    if(start===end)return
    try{
      await navigator.clipboard.writeText(source.slice(start,end))
      if(cut && history.current!.current.text===source)apply(replaceSelection(source,start,end,""))
    }catch{toast.error(cut ? "Браузер не дозволив вирізати. Скористайтеся Ctrl+X." : "Браузер не дозволив копіювання. Скористайтеся Ctrl+C.");focus()}
  }
  async function paste(){
    const source=history.current!.current.text
    const {start,end}=selection.current
    try{
      const text=await navigator.clipboard.readText()
      if(!text){toast("У буфері немає тексту");return}
      if(history.current!.current.text!==source){toast("Текст уже змінився. Вставте ще раз у потрібне місце.");return}
      apply(replaceSelection(source,start,end,text))
    }catch{toast.error("Браузер не дозволив вставлення з меню. Скористайтеся Ctrl+V.");focus()}
  }
  function openLink(){const {start,end}=selection.current;linkOpening.current=true;setLinkError("");setLink({label:history.current!.current.text.slice(start,end),url:"",source:history.current!.current.text,start,end})}
  const selected=menuState.selected
  const writable=!disabled && !readOnly
  const editor = (
    <ContextMenu onOpenChange={open=>{if(open){remember();setMenuState({selected:selection.current.start!==selection.current.end,undo:history.current!.canUndo,redo:history.current!.canRedo})}setMenuOpen(open)}}>
        <ContextMenuTrigger asChild disabled={disabled || (mobile && !compact)}>
          <textarea {...props} ref={ref} value={value} maxLength={maxLength} disabled={disabled} readOnly={readOnly}
            onChange={event=>{const element=event.currentTarget;history.current!.record({text:element.value,start:element.selectionStart,end:element.selectionEnd},(event.nativeEvent as InputEvent).inputType==="insertText");selection.current={start:element.selectionStart,end:element.selectionEnd};onValueChange(element.value)}}
            onBeforeInput={event=>{remember();onBeforeInput?.(event)}}
            onSelect={event=>{if(!menuOpen)remember();onSelect?.(event)}}
            onContextMenu={event=>{remember();onContextMenu?.(event)}}
            onKeyDown={event=>{
              onKeyDown?.(event)
              if(event.defaultPrevented){event.stopPropagation();return}
              if(!event.nativeEvent.isComposing && editable() && (event.ctrlKey || event.metaKey) && !event.altKey){
                remember();const key=event.key.toLowerCase()
                if(key==="z"){event.preventDefault();if(event.shiftKey)redo();else undo()}
                else if(key==="y"){event.preventDefault();redo()}
                else if(key==="k"){event.preventDefault();openLink()}
                else {const format=formats.find(item=>item.keys.toLowerCase().split("+").at(-1)===key && item.keys.includes("Shift")===event.shiftKey);if(format){event.preventDefault();inline(format.kind)}}
              }
              if(event.defaultPrevented)event.stopPropagation()
            }}/>
        </ContextMenuTrigger>
        <ContextMenuContent aria-label="Дії з текстом" onCloseAutoFocus={event=>{event.preventDefault();if(!linkOpening.current)focus()}}>
          <ContextMenuItem disabled={!writable || !menuState.undo} onSelect={undo}><Undo2/>Скасувати дію<ContextMenuShortcut>Ctrl+Z</ContextMenuShortcut></ContextMenuItem>
          <ContextMenuItem disabled={!writable || !menuState.redo} onSelect={redo}><Redo2/>Повторити дію<ContextMenuShortcut>Ctrl+Y</ContextMenuShortcut></ContextMenuItem>
          <ContextMenuSeparator/>
          <ContextMenuItem disabled={!selected || !writable} onSelect={()=>void copy(true)}><Scissors/>Вирізати<ContextMenuShortcut>Ctrl+X</ContextMenuShortcut></ContextMenuItem>
          <ContextMenuItem disabled={!selected} onSelect={()=>void copy()}><Copy/>Копіювати<ContextMenuShortcut>Ctrl+C</ContextMenuShortcut></ContextMenuItem>
          <ContextMenuItem disabled={!writable} onSelect={()=>void paste()}><Clipboard/>Вставити<ContextMenuShortcut>Ctrl+V</ContextMenuShortcut></ContextMenuItem>
          <ContextMenuItem disabled={!selected || !writable} onSelect={()=>apply(replaceSelection(value,selection.current.start,selection.current.end,""))}>Видалити</ContextMenuItem>
          <ContextMenuSeparator/>
          <ContextMenuSub><ContextMenuSubTrigger disabled={!selected || !writable}>Форматування</ContextMenuSubTrigger><ContextMenuSubContent>
            {formats.map(({kind,label,keys,icon:Icon})=><ContextMenuItem key={kind} onSelect={()=>inline(kind)}><Icon/>{label}<ContextMenuShortcut>{keys}</ContextMenuShortcut></ContextMenuItem>)}
            <ContextMenuItem onSelect={()=>apply(formatLines(value,selection.current.start,selection.current.end,"quote"))}><Quote/>Цитата</ContextMenuItem>
            <ContextMenuItem onSelect={openLink}><Link2/>Посилання<ContextMenuShortcut>Ctrl+K</ContextMenuShortcut></ContextMenuItem>
            <ContextMenuSeparator/><ContextMenuItem onSelect={()=>apply(clearTextFormatting(value,selection.current.start,selection.current.end))}><RemoveFormatting/>Прибрати форматування</ContextMenuItem>
          </ContextMenuSubContent></ContextMenuSub>
          <ContextMenuSeparator/>
          <ContextMenuItem disabled={!value.length} onSelect={()=>{selection.current={start:0,end:value.length};history.current!.move(0,value.length);focus()}}>Вибрати все<ContextMenuShortcut>Ctrl+A</ContextMenuShortcut></ContextMenuItem>
        </ContextMenuContent>
    </ContextMenu>
  )
  const toolbar = mobile && !compact ? (
    <div className="mt-1">
        <button type="button" aria-expanded={mobileFormatOpen} onClick={()=>setMobileFormatOpen(open=>!open)} className="inline-flex min-h-9 items-center gap-2 rounded-lg px-2 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
          <Type className="size-4"/>Форматування
        </button>
        {mobileFormatOpen && <div role="toolbar" aria-label="Форматування" className="mt-1 flex flex-wrap gap-1 rounded-xl border bg-card p-1.5">
          {formats.map(({kind,label,icon:Icon})=><button key={kind} type="button" aria-label={label} title={label} disabled={!writable} onClick={()=>inline(kind)} className="grid size-9 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-40"><Icon className="size-4"/></button>)}
          <button type="button" aria-label="Цитата" title="Цитата" disabled={!writable} onClick={()=>apply(formatLines(value,selection.current.start,selection.current.end,"quote"))} className="grid size-9 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-40"><Quote className="size-4"/></button>
          <button type="button" aria-label="Посилання" title="Посилання" disabled={!writable} onClick={openLink} className="grid size-9 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-40"><Link2 className="size-4"/></button>
          <button type="button" aria-label="Прибрати форматування" title="Прибрати форматування" disabled={!writable} onClick={()=>apply(clearTextFormatting(value,selection.current.start,selection.current.end))} className="grid size-9 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-40"><RemoveFormatting className="size-4"/></button>
        </div>}
    </div>
  ) : null
  return <>
    {compact ? editor : <div>{editor}{toolbar}</div>}
    <Dialog open={!!link} onOpenChange={open=>{if(!open){linkOpening.current=false;setLink(null)}}}>
      <DialogContent onCloseAutoFocus={event=>{event.preventDefault();linkOpening.current=false;focus()}}>
        <DialogHeader><DialogTitle>Додати посилання</DialogTitle><DialogDescription>Виділений текст стане назвою посилання.</DialogDescription></DialogHeader>
        <label className="space-y-1 text-sm">Текст<Input value={link?.label ?? ""} maxLength={maxLength} onChange={event=>setLink(current=>current ? {...current,label:event.target.value}:null)}/></label>
        <label className="space-y-1 text-sm">Адреса<Input type="url" placeholder="https://…" value={link?.url ?? ""} onChange={event=>setLink(current=>current ? {...current,url:event.target.value}:null)}/></label>
        {linkError && <p role="alert" className="text-sm text-destructive">{linkError}</p>}
        <DialogFooter><Button type="button" variant="outline" onClick={()=>{linkOpening.current=false;setLink(null)}}>Скасувати</Button><Button type="button" onClick={()=>{
          if(!link)return
          let url:URL;try{url=new URL(link.url.trim());if(!["https:","http:"].includes(url.protocol) || url.username || url.password)throw new Error()}catch{setLinkError("Вкажіть коректну адресу http:// або https:// без пароля.");return}
          if(history.current!.current.text!==link.source){setLinkError("Текст уже змінився. Закрийте це вікно й виділіть текст ще раз.");return}
          const label=(link.label.trim() || url.href).replace(/([\\\[\]])/g,"\\$1")
          const edit=replaceSelection(value,link.start,link.end,`[${label}](${url.href.replace(/\(/g,"%28").replace(/\)/g,"%29")})`)
          if(edit.text.length>maxLength){setLinkError("Посилання перевищує обмеження довжини допису.");return}
          apply(edit);linkOpening.current=false;setLink(null)
        }}>Застосувати</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  </>
})

export function FormattedTextarea({className,...props}:Props){
  return <PostTextEditor data-slot="textarea" className={cn("field-sizing-content min-h-16 w-full rounded-md border border-input bg-background px-3 py-2 text-base outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-4 focus-visible:ring-ring/15 disabled:cursor-not-allowed disabled:opacity-50 md:text-sm",className)} {...props}/>
}

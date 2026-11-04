import test from "node:test"
import assert from "node:assert/strict"
import React,{act,useRef,useState} from "react"
import {JSDOM} from "jsdom"

test("quick composer opens Glow or the file picker in the click gesture, and shared fields preserve shortcuts",async()=>{
  const dom=new JSDOM('<div id="root"></div>',{url:"https://lumyn.invalid",pretendToBeVisual:true})
  const previous=new Map()
  const expose=(name,value)=>{previous.set(name,Object.getOwnPropertyDescriptor(globalThis,name));Object.defineProperty(globalThis,name,{configurable:true,writable:true,value})}
  let root
  try{
    for(const name of ["window","document","navigator","HTMLElement","HTMLInputElement","HTMLTextAreaElement","Element","Node","NodeFilter","CustomEvent","MutationObserver","Event","KeyboardEvent"])expose(name,name==="window" ? dom.window : dom.window[name])
    expose("getComputedStyle",dom.window.getComputedStyle.bind(dom.window));expose("requestAnimationFrame",dom.window.requestAnimationFrame.bind(dom.window));expose("cancelAnimationFrame",dom.window.cancelAnimationFrame.bind(dom.window));expose("IS_REACT_ACT_ENVIRONMENT",true)
    const {ComposerLauncher}=await import("../src/components/feed/composer-launcher.tsx")
    const {FormattedTextarea}=await import("../src/components/post-text-editor.tsx")
    const {createRoot}=await import("react-dom/client")
    let gesture=false,pickerCalls=0,submits=0,enterCalls=0,parentShortcuts=0,fieldRef
    const order=[]
    const inputClick=dom.window.HTMLInputElement.prototype.click
    dom.window.HTMLInputElement.prototype.click=function(){if(this.type==="file"){assert.equal(gesture,true,"file chooser is called before the user click gesture ends");pickerCalls++;order.push("picker")}else inputClick.call(this)}
    function App(){
      const[open,setOpen]=useState(false),[mode,setMode]=useState("permanent"),[value,setValue]=useState("текст")
      const file=useRef(null),editor=useRef(null);fieldRef=editor
      return React.createElement("form",{onSubmit:event=>{event.preventDefault();submits++},"data-mode":mode},
        React.createElement("input",{ref:file,type:"file",hidden:true}),
        React.createElement("button",{type:"button",id:"reset",onClick:()=>{setOpen(false);setMode("permanent")}},"Reset"),
        open ? React.createElement(FormattedTextarea,{ref:editor,value,onValueChange:setValue,maxLength:4000,onKeyDown:event=>{
          if(event.key==="Enter"){event.preventDefault();enterCalls++}
          if(event.ctrlKey && event.key==="k"){event.preventDefault();parentShortcuts++}
        }}) : React.createElement(ComposerLauncher,{avatar:React.createElement("button",{type:"button"},"Avatar"),placeholder:"Що нового?",photoLabel:"Додати фото",glowLabel:"Написати Glow",glow:mode==="glow",disabled:false,uploading:false,inputRef:file,onOpen:action=>{order.push("open:"+action);setOpen(true);if(action==="glow")setMode("glow")}}))
    }
    root=createRoot(document.getElementById("root"))
    await act(async()=>root.render(React.createElement(App)))
    const click=async element=>act(async()=>{gesture=true;element.click();gesture=false})
    assert.equal(document.querySelector("button button"),null)
    const file=document.querySelector('input[type="file"]')
    await click(document.querySelector('[aria-label="Написати Glow"]'))
    assert.equal(document.querySelector("form").dataset.mode,"glow");assert.ok(document.querySelector("textarea"));assert.equal(pickerCalls,0)
    assert.ok(fieldRef.current===document.querySelector("textarea"),"form editor forwards its actual text-area reference")
    assert.equal(fieldRef.current.maxLength,4000)
    await click(document.getElementById("reset"));order.length=0
    await click(document.querySelector('[aria-label="Додати фото"]'))
    assert.deepEqual(order,["open:photo","picker"]);assert.equal(pickerCalls,1)
    assert.ok(file===document.querySelector('input[type="file"]'),"expansion retains the already-mounted file input")
    assert.equal(submits,0,"quick buttons never submit their surrounding form")
    const editor=document.querySelector("textarea")
    await act(async()=>{editor.focus();editor.setSelectionRange(0,5);editor.dispatchEvent(new dom.window.KeyboardEvent("keydown",{key:"b",ctrlKey:true,bubbles:true,cancelable:true}))})
    assert.equal(editor.value,"**текст**")
    await act(async()=>editor.dispatchEvent(new dom.window.KeyboardEvent("keydown",{key:"Enter",bubbles:true,cancelable:true})))
    assert.equal(enterCalls,1);assert.equal(editor.value,"**текст**")
    await act(async()=>editor.dispatchEvent(new dom.window.KeyboardEvent("keydown",{key:"k",ctrlKey:true,bubbles:true,cancelable:true})))
    assert.equal(parentShortcuts,1);assert.equal(document.querySelector('[role="dialog"]'),null,"article-style parent shortcuts do not also open the generic link dialog")
    await act(async()=>root.unmount());root=null
  }finally{
    if(root)await act(async()=>root.unmount())
    dom.window.close()
    for(const[name,descriptor]of previous){if(descriptor)Object.defineProperty(globalThis,name,descriptor);else delete globalThis[name]}
  }
})

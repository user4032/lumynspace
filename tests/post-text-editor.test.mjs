import test from "node:test"
import assert from "node:assert/strict"
import React,{act,useState} from "react"
import {JSDOM} from "jsdom"

test("post editor preserves selection across formatting, history and clipboard menus",async()=>{
  const dom=new JSDOM('<div id="root"></div>',{url:"https://lumyn.invalid",pretendToBeVisual:true})
  const mediaQueries=[]
  dom.window.matchMedia=query=>{
    const listeners=new Set()
    const media={matches:false,media:query,addEventListener:(_type,listener)=>listeners.add(listener),removeEventListener:(_type,listener)=>listeners.delete(listener),listeners}
    mediaQueries.push(media)
    return media
  }
  const previous=new Map()
  const expose=(name,value)=>{previous.set(name,Object.getOwnPropertyDescriptor(globalThis,name));Object.defineProperty(globalThis,name,{configurable:true,writable:true,value})}
  let root
  try{
    for(const name of ["window","document","navigator","HTMLElement","HTMLInputElement","HTMLTextAreaElement","Element","Node","NodeFilter","CustomEvent","MutationObserver","Event","KeyboardEvent","MouseEvent","DOMRect"])expose(name,name==="window" ? dom.window : dom.window[name])
    expose("getComputedStyle",dom.window.getComputedStyle.bind(dom.window));expose("requestAnimationFrame",dom.window.requestAnimationFrame.bind(dom.window));expose("cancelAnimationFrame",dom.window.cancelAnimationFrame.bind(dom.window));expose("IS_REACT_ACT_ENVIRONMENT",true)
    expose("ResizeObserver",class{observe(){}unobserve(){}disconnect(){}})
    let clipboard="вставка",denyWrite=false
    let interactionActive=false
    const notifyInteraction=active=>{interactionActive=active}
    Object.defineProperty(dom.window.navigator,"clipboard",{value:{writeText:async text=>{if(denyWrite)throw new Error("denied");clipboard=text},readText:async()=>clipboard}})
    const {PostTextEditor}=await import("../src/components/post-text-editor.tsx")
    const {BuilderFormats}=await import("../src/components/projects/builder-formats.tsx")
    const {Button}=await import("../src/components/ui/button.tsx")
    const {createRoot}=await import("react-dom/client")
    function App(){const[value,setValue]=useState("текст далі"),[chatDraft,setChatDraft]=useState("");return React.createElement(React.Fragment,null,React.createElement(PostTextEditor,{value,onValueChange:setValue,onInteractionChange:notifyInteraction,maxLength:80,"aria-label":"Допис"}),React.createElement("div",{"data-chat-editor":true},React.createElement(PostTextEditor,{compact:true,value:chatDraft,onValueChange:setChatDraft,maxLength:80,"aria-label":"Чат"})),React.createElement(BuilderFormats,{text:value,onChange:setValue,disabled:false}),React.createElement(Button,{title:"Кастомна підказка"},"Hint"))}
    root=createRoot(document.getElementById("root"))
    const settle=()=>new Promise(resolve=>setTimeout(resolve,35))
    await act(async()=>root.render(React.createElement(App)))
    const editor=()=>document.querySelector("textarea")
    const select=(start,end)=>{editor().focus();editor().setSelectionRange(start,end)}
    const key=(letter,shiftKey=false)=>editor().dispatchEvent(new dom.window.KeyboardEvent("keydown",{key:letter,ctrlKey:true,shiftKey,bubbles:true,cancelable:true}))
    await act(async()=>{select(0,5);key("b");await settle()})
    assert.equal(editor().value,"**текст** далі")
    assert.equal(editor().selectionStart,2);assert.equal(editor().selectionEnd,7)
    await act(async()=>{key("z");await settle()});assert.equal(editor().value,"текст далі")
    await act(async()=>{key("y");await settle()});assert.equal(editor().value,"**текст** далі")
    async function menu(start,end){await act(async()=>{select(start,end);editor().dispatchEvent(new dom.window.MouseEvent("contextmenu",{bubbles:true,cancelable:true,button:2,clientX:50,clientY:50}));await settle()})}
    const menuItem=label=>[...document.querySelectorAll('[role="menuitem"]')].find(element=>element.textContent.startsWith(label))
    await menu(2,7)
    assert.ok(document.querySelector('[role="menu"][aria-label="Дії з текстом"]'))
    assert.equal(interactionActive,true,"story playback can stay paused while the context menu owns focus")
    await act(async()=>{menuItem("Копіювати").click();await settle()})
    assert.equal(clipboard,"текст");assert.equal(editor().value,"**текст** далі")
    assert.equal(interactionActive,false)
    denyWrite=true;await menu(2,7)
    await act(async()=>{menuItem("Вирізати").click();await settle()})
    assert.equal(editor().value,"**текст** далі","failed cut never deletes text")
    denyWrite=false;clipboard="новий";await menu(2,7)
    await act(async()=>{menuItem("Вставити").click();await settle()})
    assert.equal(editor().value,"**новий** далі")
    await act(async()=>{key("z");await settle()});assert.equal(editor().value,"**текст** далі")
    clipboard="x".repeat(100);await menu(2,7)
    await act(async()=>{menuItem("Вставити").click();await settle()})
    assert.equal(editor().value,"**текст** далі","oversized clipboard data leaves the post intact")
    await menu(2,7)
    await act(async()=>{const submenu=menuItem("Форматування");submenu.focus();submenu.dispatchEvent(new dom.window.KeyboardEvent("keydown",{key:"ArrowRight",bubbles:true,cancelable:true}));await settle()})
    assert.ok(menuItem("Жирний"),"formatting submenu opens with the selected range preserved")
    await act(async()=>{menuItem("Жирний").click();await settle()})
    assert.equal(editor().value,"текст далі","formatting from the context menu toggles the original selection")
    await act(async()=>{key("z");await settle()});assert.equal(editor().value,"**текст** далі")
    const format=[...document.querySelectorAll('button')].find(button=>button.textContent==="Шаблони допису")
    assert.ok(format)
    assert.equal(document.querySelector("select"),null)
    await act(async()=>{format.focus();format.click();await settle()})
    const dialog=document.querySelector('[role="dialog"]')
    assert.ok(dialog,"post templates open as a dialog")
    const apply=[...dialog.querySelectorAll('button')].find(button=>button.textContent==="Застосувати")
    await act(async()=>{apply.click();await settle()})
    assert.ok(editor().value.startsWith("Що вже працює\n**текст** далі\n\nЩо змінилося"),"structured templates preserve the current formatted draft")
    assert.equal(document.querySelector('[title="Кастомна підказка"]'),null,"button hints never emit native title attributes")
    await act(async()=>{
      for(const media of mediaQueries){media.matches=true;media.listeners.forEach(listener=>listener())}
      await settle()
    })
    const chatEditor=document.querySelector('[data-chat-editor]')
    assert.equal(chatEditor.querySelector('[role="toolbar"]'),null,"compact chat editor has no mobile formatting row")
    assert.equal(chatEditor.querySelector("button"),null,"compact chat editor leaves the composer bubble bare")
    await act(async()=>{editor().dispatchEvent(new dom.window.MouseEvent("contextmenu",{bubbles:true,cancelable:true,button:2,clientX:50,clientY:50}));await settle()})
    assert.equal(document.querySelector('[role="menu"][aria-label="Дії з текстом"]'),null,"mobile text selection does not open the blocking custom context menu")
    await act(async()=>{
      const start=document.querySelectorAll("textarea")[0]
      start.focus();start.setSelectionRange(0,2);start.dispatchEvent(new dom.window.Event("select",{bubbles:true}))
      const formatting=[...document.querySelectorAll("button")].find(button=>button.textContent.includes("Форматування"))
      assert.ok(formatting,"mobile formatting is available in normal document flow")
      formatting.click();await settle()
    })
    assert.ok(document.querySelector('[role="toolbar"][aria-label="Форматування"]'))
    await act(async()=>{document.querySelector('[role="toolbar"] button[aria-label="Жирний"]').click();await settle()})
    assert.ok(editor().value.startsWith("**Що**"),"mobile formatting applies to the saved selection without covering the editor")
    await act(async()=>{const chat=chatEditor.querySelector("textarea");chat.focus();chat.setSelectionRange(0,0);chat.dispatchEvent(new dom.window.MouseEvent("contextmenu",{bubbles:true,cancelable:true,button:2,clientX:50,clientY:50}));await settle()})
    assert.ok(document.querySelector('[role="menu"][aria-label="Дії з текстом"]'),"compact chat editor keeps the context menu on mobile")
    await act(async()=>root.unmount());root=null
  }finally{
    if(root)await act(async()=>root.unmount())
    dom.window.close()
    for(const[name,descriptor]of previous){if(descriptor)Object.defineProperty(globalThis,name,descriptor);else delete globalThis[name]}
  }
})

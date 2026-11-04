import test from "node:test"
import assert from "node:assert/strict"
import React,{act,useRef,useState} from "react"
import {JSDOM} from "jsdom"

test("delete confirmation escapes card stacking and clipping, preserves failures and blocks repeat clicks",async()=>{
  const dom=new JSDOM('<div id="root"></div>',{url:"https://lumyn.invalid",pretendToBeVisual:true})
  const previous=new Map()
  const expose=(name,value)=>{previous.set(name,Object.getOwnPropertyDescriptor(globalThis,name));Object.defineProperty(globalThis,name,{configurable:true,writable:true,value})}
  let root
  try{
    for(const name of ["window","document","navigator","HTMLElement","HTMLInputElement","Element","Node","NodeFilter","CustomEvent","MutationObserver","Event","KeyboardEvent"])
      expose(name,name==="window" ? dom.window : dom.window[name])
    expose("getComputedStyle",dom.window.getComputedStyle.bind(dom.window));expose("IS_REACT_ACT_ENVIRONMENT",true)
    const {PostDeleteDialog}=await import("../src/components/feed/post-delete-dialog.tsx")
    const {createRoot}=await import("react-dom/client")
    let calls=0,cardClicks=0,finish
    function App(){
      const[open,setOpen]=useState(false),[pending,setPending]=useState(false),[error,setError]=useState("")
      const trigger=useRef(null)
      return React.createElement("article",{id:"card",style:{transform:"translateY(2px)",overflow:"hidden",isolation:"isolate"},onClick:()=>cardClicks++},
        React.createElement("button",{ref:trigger,onClick:event=>{event.stopPropagation();setOpen(true)}},"Відкрити видалення"),
        React.createElement(PostDeleteDialog,{open,onOpenChange:setOpen,pending,error,returnFocusRef:trigger,title:"Видалити допис?",description:"Підтвердьте видалення",cancelLabel:"Скасувати",deleteLabel:"Видалити",onConfirm:async()=>{
          calls++;setPending(true)
          const ok=await new Promise(resolve=>{finish=resolve})
          if(ok)setOpen(false);else setError("Не вдалося видалити")
          setPending(false)
        }}))
    }
    root=createRoot(document.getElementById("root"))
    const settle=()=>new Promise(resolve=>setTimeout(resolve,25))
    await act(async()=>root.render(React.createElement(App)))
    const trigger=()=>document.querySelector("#card>button")
    const modal=()=>document.querySelector('[role="dialog"]')
    const action=label=>[...modal().querySelectorAll("button")].find(button=>button.textContent===label)
    await act(async()=>{trigger().click();await settle()})
    assert.ok(modal())
    assert.equal(document.getElementById("card").contains(modal()),false,"dialog is not inside the transformed, clipped card")
    assert.equal(document.getElementById("root").contains(modal()),false,"content is portaled to the document body")
    const overlay=document.querySelector('[data-slot="dialog-overlay"]')
    assert.equal(document.getElementById("card").contains(overlay),false)
    assert.ok(modal().className.includes("z-[110]") && overlay.className.includes("z-[109]"))
    assert.ok(document.activeElement===action("Скасувати"),"initial focus is on the safe action")
    await act(async()=>action("Видалити").click())
    assert.equal(calls,1)
    assert.ok(action("Видалити").disabled && action("Скасувати").disabled)
    await act(async()=>{action("Видалити").click();document.dispatchEvent(new dom.window.KeyboardEvent("keydown",{key:"Escape",bubbles:true}));await settle()})
    assert.equal(calls,1);assert.ok(modal(),"pending deletion cannot be dismissed")
    await act(async()=>{finish(false);await settle()})
    assert.equal(modal().querySelector('[role="alert"]').textContent,"Не вдалося видалити")
    assert.equal(action("Видалити").disabled,false)
    await act(async()=>{overlay.click();await settle()})
    assert.equal(cardClicks,0,"overlay clicks must not open the post behind the dialog")
    await act(async()=>{action("Скасувати").click();await settle()})
    await act(async()=>{await settle()})
    assert.ok(!modal())
    assert.ok(document.activeElement===trigger())
    assert.notEqual(document.body.style.pointerEvents,"none")
    await act(async()=>root.unmount());root=null
  }finally{
    if(root)await act(async()=>root.unmount())
    dom.window.close()
    for(const[name,descriptor]of previous){if(descriptor)Object.defineProperty(globalThis,name,descriptor);else delete globalThis[name]}
  }
})

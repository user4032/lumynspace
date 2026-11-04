import test from "node:test"
import assert from "node:assert/strict"
import React,{act} from "react"
import {JSDOM} from "jsdom"

test("scrolling never fetches another feed page without an explicit load request",async()=>{
  const dom=new JSDOM('<div id="root"></div>',{url:"https://lumyn.invalid"})
  const originals=new Map()
  const expose=(name,value)=>{originals.set(name,Object.getOwnPropertyDescriptor(globalThis,name));Object.defineProperty(globalThis,name,{configurable:true,writable:true,value})}
  let root
  try {
    expose("window",dom.window);expose("document",dom.window.document);expose("navigator",dom.window.navigator);expose("IS_REACT_ACT_ENVIRONMENT",true)
    let observers=0
    expose("IntersectionObserver",class {constructor(){observers++}observe(){}disconnect(){}})
    const {useInfiniteFeed}=await import("../src/hooks/useInfiniteFeed.ts")
    const {createRoot}=await import("react-dom/client")
    function Probe(){const feed=useInfiniteFeed("for-you");return React.createElement("button",{onClick:feed.loadNext,disabled:feed.loading,"data-count":feed.posts.length},"Next")}
    root=createRoot(document.getElementById("root"))
    await act(async()=>root.render(React.createElement(Probe)))
    await act(async()=>{await new Promise(resolve=>setTimeout(resolve,600))})
    const count=()=>Number(document.querySelector("button").dataset.count)
    const first=count()
    assert.ok(first>0)
    await act(async()=>{window.dispatchEvent(new dom.window.Event("scroll"));await new Promise(resolve=>setTimeout(resolve,850))})
    assert.equal(count(),first)
    assert.equal(observers,0)
    await act(async()=>document.querySelector("button").click())
    await act(async()=>{await new Promise(resolve=>setTimeout(resolve,850))})
    assert.ok(count()>first)
    await act(async()=>root.unmount());root=null
  } finally {
    if(root)await act(async()=>root.unmount())
    dom.window.close()
    for(const[name,descriptor]of originals){if(descriptor)Object.defineProperty(globalThis,name,descriptor);else delete globalThis[name]}
  }
})

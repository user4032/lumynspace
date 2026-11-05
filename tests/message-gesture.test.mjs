import test from 'node:test'
import assert from 'node:assert/strict'
import React,{act} from 'react'
import {JSDOM} from 'jsdom'
import {MessageGesture} from '../src/components/chat/message-gesture.tsx'

test('message gestures keep swipe capture transferred from text, cancel on scroll and expose long-press/keyboard actions',async()=>{
  const previous={window:globalThis.window,document:globalThis.document,Element:globalThis.Element,act:globalThis.IS_REACT_ACT_ENVIRONMENT,navigator:Object.getOwnPropertyDescriptor(globalThis,'navigator')}
  const dom=new JSDOM('<div id="root"></div>',{url:'https://lumyn.test'})
  let root
  try{
    globalThis.window=dom.window;globalThis.document=dom.window.document;globalThis.Element=dom.window.Element;globalThis.IS_REACT_ACT_ENVIRONMENT=true
    Object.defineProperty(globalThis,'navigator',{configurable:true,value:dom.window.navigator})
    const {createRoot}=await import('react-dom/client')
    root=createRoot(document.getElementById('root'))
    let replies=0,holds=0,clicks=0
    await act(async()=>root.render(React.createElement(MessageGesture,{onHold:()=>holds++,onReply:()=>replies++},React.createElement('span',{onClick:()=>clicks++},'Повідомлення'),React.createElement('button',null,'Дія'))))
    const bubble=document.querySelector('[data-message-gesture]'),text=bubble.querySelector('span'),button=bubble.querySelector('button')
    const pointer=async(type,x=100,y=100,target=text)=>act(async()=>{const event=new dom.window.Event(type,{bubbles:true,cancelable:true});Object.assign(event,{pointerId:1,pointerType:'touch',isPrimary:true,clientX:x,clientY:y});target.dispatchEvent(event)})
    bubble.setPointerCapture=()=>{const event=new dom.window.Event('lostpointercapture',{bubbles:true});Object.assign(event,{pointerId:1});text.dispatchEvent(event)}
    await pointer('pointerdown');await pointer('pointermove',75);await pointer('pointermove',40);await pointer('pointerup',40)
    assert.equal(replies,1,'transferring implicit capture from the inner text must not reset the swipe')
    await act(async()=>text.click());assert.equal(clicks,0,'swipe does not also activate bubble content')
    await pointer('pointerdown');await pointer('pointermove',100,65);await act(async()=>{await new Promise(resolve=>setTimeout(resolve,470))});await pointer('pointerup',100,65)
    assert.equal(holds,0);assert.equal(replies,1,'vertical scrolling has no reply action')
    await pointer('pointerdown');await act(async()=>{await new Promise(resolve=>setTimeout(resolve,470))});await pointer('pointerup')
    assert.equal(holds,1)
    await pointer('pointerdown',100,100,button);await act(async()=>{await new Promise(resolve=>setTimeout(resolve,470))});await pointer('pointerup',100,100,button)
    assert.equal(holds,1,'interactive controls retain their own touch behavior')
    await act(async()=>bubble.dispatchEvent(new dom.window.KeyboardEvent('keydown',{key:'F10',shiftKey:true,bubbles:true})))
    assert.equal(holds,2,'keyboard users can open the same actions')
  }finally{
    if(root)await act(async()=>root.unmount())
    dom.window.close();globalThis.window=previous.window;globalThis.document=previous.document;globalThis.Element=previous.Element;globalThis.IS_REACT_ACT_ENVIRONMENT=previous.act
    if(previous.navigator)Object.defineProperty(globalThis,'navigator',previous.navigator)
  }
})

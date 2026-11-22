import test from 'node:test'
import assert from 'node:assert/strict'
import {JSDOM} from 'jsdom'
import Module,{createRequire} from 'node:module'
import {messageDeliveryState,newerReadAt,observeChatReads} from '../src/lib/chat-read-receipts.ts'

test('delivery states require a server acknowledgement and preserve PostgreSQL microsecond boundaries',()=>{
  const createdAt='2026-11-22T12:00:00.123456Z'
  for(const delivery of ['queued','sending','failed']) assert.equal(messageDeliveryState({createdAt,delivery},'2099-01-01T00:00:00Z'),delivery)
  assert.equal(messageDeliveryState({createdAt},null),'sent')
  assert.equal(messageDeliveryState({createdAt},'invalid'),'sent')
  assert.equal(messageDeliveryState({createdAt},'2026-11-22T12:00:00.123455Z'),'sent')
  assert.equal(messageDeliveryState({createdAt},'2026-11-22T14:00:00.123456+02:00'),'read')
  assert.equal(messageDeliveryState({createdAt},'2026-11-22T12:00:00.123457Z'),'read')
  assert.equal(newerReadAt(createdAt,'2026-11-22T12:00:00.123455Z'),createdAt,'late events cannot move a read receipt backwards')
  assert.equal(newerReadAt(createdAt,'invalid'),createdAt)
})

test('read acknowledgements stop in hidden, unfocused, covered and offline chats and never include offscreen messages',async()=>{
  const dom=new JSDOM('<div id="chat"><div data-receipt-id="visible" data-receipt-at="2026-11-22T12:00:00Z"></div><div data-receipt-id="below" data-receipt-at="2026-11-22T12:01:00Z"></div></div>',{url:'https://lumyn.test'})
  const previous={window:globalThis.window,document:globalThis.document,navigator:Object.getOwnPropertyDescriptor(globalThis,'navigator')}
  let stop,hidden=true,focused=true,online=true,belowTop=900,fail=false
  const calls=[]
  try{
    globalThis.window=dom.window;globalThis.document=dom.window.document
    Object.defineProperty(globalThis,'navigator',{configurable:true,value:{get onLine(){return online}}})
    Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>hidden?'hidden':'visible'})
    document.hasFocus=()=>focused
    const root=document.getElementById('chat'),visible=root.children[0],below=root.children[1]
    root.getBoundingClientRect=()=>({top:50,bottom:700,width:400,height:650})
    visible.getBoundingClientRect=()=>({top:100,bottom:150,width:200,height:50})
    below.getBoundingClientRect=()=>({top:belowTop,bottom:belowTop+50,width:200,height:50})
    stop=observeChatReads(root,undefined,async id=>{calls.push(id);return{ok:!fail}})
    const tick=async()=>{window.dispatchEvent(new window.Event('focus'));await new Promise(r=>setTimeout(r,350))}
    await tick();assert.deepEqual(calls,[])
    hidden=false;focused=false;await tick();assert.deepEqual(calls,[])
    focused=true;online=false;await tick();assert.deepEqual(calls,[])
    online=true;root.setAttribute('aria-hidden','true');await tick();assert.deepEqual(calls,[])
    root.removeAttribute('aria-hidden');await tick();assert.deepEqual(calls,['visible'])
    await tick();assert.deepEqual(calls,['visible'],'unchanged visible history does not repeatedly write')
    belowTop=200;fail=true;await tick();assert.deepEqual(calls,['visible','below'])
    fail=false;await tick();assert.deepEqual(calls,['visible','below','below'],'failed acknowledgements remain retryable')
    stop();await tick();assert.equal(calls.length,3)
  }finally{stop?.();dom.window.close();globalThis.window=previous.window;globalThis.document=previous.document;if(previous.navigator)Object.defineProperty(globalThis,'navigator',previous.navigator)}
})

test('read action derives the viewer and bounds the watermark and notification update to one accessible incoming message',async()=>{
  const require=createRequire(import.meta.url),replaced=[]
  const stub=(name,exports)=>{const id=require.resolve(name);replaced.push([id,require.cache[id]]);const m=new Module(id);m.exports=exports;m.loaded=true;require.cache[id]=m}
  const conversationId='10000000-0000-4000-8000-000000000001',messageId='20000000-0000-4000-8000-000000000001',me='30000000-0000-4000-8000-000000000001',at='2026-11-22T12:00:00.123456+00:00'
  let authenticated=true,accessible=true
  const operations=[]
  const client={auth:{getClaims:async()=>({data:{claims:authenticated?{sub:me}:null}})},from:table=>{
    const operation={table,filters:[],values:null}
    const q={select:()=>q,eq:(...v)=>{operation.filters.push(['eq',...v]);return q},neq:(...v)=>{operation.filters.push(['neq',...v]);return q},match:v=>{for(const [k,x]of Object.entries(v))operation.filters.push(['eq',k,x]);return q},lt:(...v)=>{operation.filters.push(['lt',...v]);return q},lte:(...v)=>{operation.filters.push(['lte',...v]);return q},is:(...v)=>{operation.filters.push(['is',...v]);return q},update:values=>{operation.values=values;return q},maybeSingle:()=>q,then:(resolve,reject)=>Promise.resolve().then(()=>{operations.push(operation);return{error:null,data:table==='messages'&&accessible?{created_at:at}:null}}).then(resolve,reject)}
    return q
  }}
  try{
    stub('server-only',{});stub('../src/lib/supabase/server.ts',{getSupabaseServerClient:async()=>client})
    const {markConversationRead}=require('../src/lib/actions/social.ts')
    assert.equal((await markConversationRead('invalid',messageId)).ok,false);assert.equal(operations.length,0)
    authenticated=false;assert.equal((await markConversationRead(conversationId,messageId)).ok,false);assert.equal(operations.length,0)
    authenticated=true;accessible=false;assert.equal((await markConversationRead(conversationId,messageId)).ok,false);assert.equal(operations.some(o=>o.values),false)
    operations.length=0;accessible=true
    assert.equal((await markConversationRead(conversationId,messageId)).ok,true)
    const target=operations.find(o=>o.table==='messages'),member=operations.find(o=>o.table==='conversation_members'),notification=operations.find(o=>o.table==='notifications')
    assert.deepEqual(target.filters,[['eq','conversation_id',conversationId],['eq','id',messageId],['neq','sender_id',me]])
    assert.deepEqual(member.values,{last_read_at:at})
    assert.deepEqual(member.filters,[['eq','conversation_id',conversationId],['eq','user_id',me],['lt','last_read_at',at]])
    assert.ok(notification.filters.some(v=>v[0]==='eq'&&v[1]==='recipient_id'&&v[2]===me))
    assert.ok(notification.filters.some(v=>v[0]==='lte'&&v[1]==='created_at'&&v[2]===at))
  }finally{for(const [id,old]of replaced){if(old)require.cache[id]=old;else delete require.cache[id]}}
})

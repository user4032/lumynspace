import test from 'node:test'
import assert from 'node:assert/strict'
import React,{act} from 'react'
import {JSDOM} from 'jsdom'
import Module,{createRequire} from 'node:module'

test('signed chat URLs cannot cross accounts through late requests or warm memory after remount',async()=>{
  const require=createRequire(import.meta.url),replaced=[]
  const stub=(path,exports)=>{const id=require.resolve(path);replaced.push([id,require.cache[id]]);const replacement=new Module(id);replacement.exports=exports;replacement.loaded=true;require.cache[id]=replacement}
  const dom=new JSDOM('<div id="root"></div>',{url:'https://lumyn.test'})
  const previous={window:globalThis.window,document:globalThis.document,act:globalThis.IS_REACT_ACT_ENVIRONMENT,navigator:Object.getOwnPropertyDescriptor(globalThis,'navigator')}
  let root,owner='alice'
  const notifications=new Set(),requests=[],authorized=[]
  const client={auth:{getClaims:async()=>({data:owner?{claims:{sub:owner,session_id:'session-'+owner}}:null}),onAuthStateChange:callback=>{notifications.add(callback);return {data:{subscription:{unsubscribe:()=>notifications.delete(callback)}}}}},storage:{from:()=>({createSignedUrls:paths=>new Promise(resolve=>requests.push({owner,paths,resolve}))})}}
  try{
    globalThis.window=dom.window;globalThis.document=dom.window.document;globalThis.IS_REACT_ACT_ENVIRONMENT=true
    Object.defineProperty(globalThis,'navigator',{configurable:true,value:dom.window.navigator})
    stub('../src/lib/supabase/client.ts',{getSupabaseBrowserClient:()=>client})
    stub('../src/lib/media-cache.ts',{authorizeMediaCache:(owner,items)=>{authorized.push({owner,items});return new Promise(()=>{})}})
    const {invalidateChatUrlCache}=await import('../src/lib/chat-url-cache.ts')
    const {useSignedUrls}=await import('../src/lib/chat-files.ts')
    const {createRoot}=await import('react-dom/client')
    function Files(){const urls=useSignedUrls([{kind:'image',path:'thread/photo.png',name:'Фото',mime:'image/png',size:12}]);return React.createElement('output',null,JSON.stringify(urls))}
    const mount=async()=>{root=createRoot(document.getElementById('root'));await act(async()=>root.render(React.createElement(Files)))}
    const resolve=async(request)=>act(async()=>{request.resolve({data:[{path:request.paths[0],signedUrl:`https://db.test/storage/v1/object/sign/chat-files/${request.paths[0]}?token=${request.owner}`}]});await Promise.resolve()})
    await mount();assert.equal(requests.length,1)
    const alice=requests[0]
    owner='bob';await act(async()=>{invalidateChatUrlCache()})
    assert.equal(requests.length,2)
    await resolve(alice)
    assert.ok(!document.querySelector('output').textContent.includes('alice'))
    assert.ok(authorized.every(entry=>entry.items.every(item=>!item.url.includes('token=alice'))))
    await resolve(requests[1])
    assert.ok(document.querySelector('output').textContent.includes('token=bob'),'optional cache readiness cannot block showing authorized media')
    await act(async()=>root.unmount());root=null
    owner='carol'
    await mount()
    assert.equal(requests.length,3,'an account change while unmounted must not reuse the previous account URL')
    assert.ok(!document.querySelector('output').textContent.includes('token=bob'))
    owner=null
    await resolve(requests[2])
    assert.ok(!document.querySelector('output').textContent.includes('token=carol'),'a late response cannot publish after logout even without an auth event')
  }finally{
    if(root)await act(async()=>root.unmount())
    for(const [id,old]of replaced){if(old)require.cache[id]=old;else delete require.cache[id]}
    dom.window.close();globalThis.window=previous.window;globalThis.document=previous.document;globalThis.IS_REACT_ACT_ENVIRONMENT=previous.act
    if(previous.navigator)Object.defineProperty(globalThis,'navigator',previous.navigator)
  }
})

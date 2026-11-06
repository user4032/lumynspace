import test from 'node:test'
import assert from 'node:assert/strict'
import {JSDOM} from 'jsdom'
import Module,{createRequire} from 'node:module'

test('desktop OAuth keeps PKCE in the app and launches only the generated authorization URL in the browser',async()=>{
  const require=createRequire(import.meta.url),id=require.resolve('../src/lib/supabase/client.ts'),old=require.cache[id]
  const dom=new JSDOM('',{url:'https://lumyn.space/login?next=%2Fmessages'}),previous=new Map()
  for(const name of ['window','sessionStorage','localStorage']){previous.set(name,Object.getOwnPropertyDescriptor(globalThis,name));Object.defineProperty(globalThis,name,{configurable:true,value:name==='window'?dom.window:dom.window[name]})}
  const calls=[],messages=[];let fail=false
  const client={auth:{signInWithOAuth:async options=>{calls.push(options);return fail?{data:{},error:new Error('denied')}:{data:{url:'https://db.supabase.co/auth/v1/authorize?fake=pkce'},error:null}}}}
  const replacement=new Module(id);replacement.exports={getSupabaseBrowserClient:()=>client};replacement.loaded=true;require.cache[id]=replacement
  try{
    dom.window.__LUMYN_DESKTOP__={port:49152,state:'a'.repeat(43)};dom.window.chrome={webview:{postMessage:message=>messages.push(message)}}
    const {startOAuthSignIn}=await import('../src/components/oauth-buttons.tsx'),{pendingLoginMethod,readRecentLogin}=await import('../src/lib/recent-login.ts')
    await startOAuthSignIn('google')
    const callback=new URL(calls[0].options.redirectTo)
    assert.equal(calls[0].options.skipBrowserRedirect,true);assert.equal(callback.pathname,'/auth/callback');assert.equal(callback.searchParams.get('desktop_port'),'49152');assert.equal(callback.searchParams.get('next'),'/messages')
    assert.deepEqual(messages,[{type:'open-auth',url:'https://db.supabase.co/auth/v1/authorize?fake=pkce'}])
    assert.equal(pendingLoginMethod(),'google');assert.equal(readRecentLogin(localStorage),null,'starting OAuth does not claim a successful login')
    fail=true;await assert.rejects(startOAuthSignIn('github'));assert.equal(pendingLoginMethod(),null)
    delete dom.window.__LUMYN_DESKTOP__;fail=false;await startOAuthSignIn('github')
    assert.equal(calls.at(-1).options.skipBrowserRedirect,undefined,'ordinary web OAuth retains the browser redirect flow')
    assert.equal(messages.length,1)
  }finally{if(old)require.cache[id]=old;else delete require.cache[id];dom.window.close();for(const[name,descriptor]of previous){if(descriptor)Object.defineProperty(globalThis,name,descriptor);else delete globalThis[name]}}
})

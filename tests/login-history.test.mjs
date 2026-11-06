import test from 'node:test'
import assert from 'node:assert/strict'
import React,{act,StrictMode} from 'react'
import {JSDOM} from 'jsdom'
import Module,{createRequire} from 'node:module'

test('login history waits for MFA, ignores late profiles after logout, and desktop completion consumes the fragment only once',async()=>{
  const require=createRequire(import.meta.url),id=require.resolve('../src/lib/supabase/client.ts'),oldModule=require.cache[id]
  const serverOnlyId=require.resolve('server-only'),oldGuard=require.cache[serverOnlyId],guard=new Module(serverOnlyId);guard.exports={};guard.loaded=true;require.cache[serverOnlyId]=guard
  const dom=new JSDOM('<div id="root"></div>',{url:'https://lumyn.test/login'})
  const names=['window','self','document','navigator','localStorage','sessionStorage','Element','IS_REACT_ACT_ENVIRONMENT'],previous=new Map()
  const expose=(name,value)=>{previous.set(name,Object.getOwnPropertyDescriptor(globalThis,name));Object.defineProperty(globalThis,name,{configurable:true,writable:true,value})}
  let root,notify,owner='one',level='aal1',active=true,pendingProfile=false,resolveProfile,exchanges=0
  const client={auth:{onAuthStateChange:callback=>{notify=callback;return {data:{subscription:{unsubscribe(){}}}}},getUser:async()=>({data:{user:{id:owner,email:owner+'@example.com',user_metadata:{}}}}),signInWithPassword:async()=>({error:null}),mfa:{getAuthenticatorAssuranceLevel:async()=>({data:{currentLevel:level,nextLevel:'aal2'},error:null}),listFactors:async()=>({data:{totp:[{id:'factor',status:'verified'}]},error:null}),challenge:async()=>({data:{id:'challenge'},error:null})},exchangeCodeForSession:async()=>{exchanges++;return {error:{message:'test expired code'}}}},rpc:async()=>({data:active}),from:()=>({select:()=>({eq:()=>({maybeSingle:()=>pendingProfile?new Promise(resolve=>{resolveProfile=resolve}):Promise.resolve({data:{username:'builder',display_name:'Builder',avatar_url:null}})})})})}
  const replacement=new Module(id);replacement.exports={getSupabaseBrowserClient:()=>client};replacement.loaded=true;require.cache[id]=replacement
  try{
    for(const name of names)expose(name,name==='window'?dom.window:name==='IS_REACT_ACT_ENVIRONMENT'?true:dom.window[name])
    const {createRoot}=await import('react-dom/client'),{LoginHistorySetup}=await import('../src/components/auth/login-history-setup.tsx')
    const {beginLoginAttempt,readRecentLogin,pendingLoginMethod}=await import('../src/lib/recent-login.ts')
    root=createRoot(document.getElementById('root'))
    await act(async()=>root.render(React.createElement(LoginHistorySetup)))
    beginLoginAttempt('github')
    const session=()=>({user:{id:owner,is_anonymous:false}})
    await act(async()=>{notify('SIGNED_IN',session());await new Promise(resolve=>setTimeout(resolve,10))})
    assert.equal(readRecentLogin(localStorage),null,'a first factor cannot write successful-login history')
    level='aal2'
    await act(async()=>{notify('MFA_CHALLENGE_VERIFIED',session());await new Promise(resolve=>setTimeout(resolve,10))})
    assert.equal(readRecentLogin(localStorage).method,'github');assert.equal(pendingLoginMethod(),null)
    owner='two';pendingProfile=true;beginLoginAttempt('google')
    await act(async()=>{notify('SIGNED_IN',session());await new Promise(resolve=>setTimeout(resolve,10))})
    await act(async()=>{notify('SIGNED_OUT',null);resolveProfile({data:{username:'late',display_name:'Late',avatar_url:null}});await Promise.resolve()})
    assert.equal(readRecentLogin(localStorage).id,'one','logout retains the last known profile and ignores a late response')
    active=false
    await act(async()=>{notify('SIGNED_IN',session());await new Promise(resolve=>setTimeout(resolve,10))})
    assert.equal(readRecentLogin(localStorage).id,'one','an ended session cannot replace history')
    active=true;level='aal1';pendingProfile=false
    const {AppRouterContext}=await import('next/dist/shared/lib/app-router-context.shared-runtime.js'),{SearchParamsContext}=await import('next/dist/shared/lib/hooks-client-context.shared-runtime.js')
    const {I18nProvider}=await import('../src/lib/i18n/context.tsx'),{PublicAccountContext}=await import('../src/components/public-account.tsx'),{LoginCard}=await import('../src/components/auth/login-card.tsx')
    const user={id:owner,username:'builder',name:'Builder',bio:'',status:'',joinedAt:'',followers:0,following:0,postsCount:0}
    const router={bfcacheId:'test',push(){},replace(){},refresh(){},prefetch(){},back(){},forward(){},hmrRefresh(){}}
    await act(async()=>root.render(React.createElement(AppRouterContext.Provider,{value:router},React.createElement(SearchParamsContext.Provider,{value:new URLSearchParams()},React.createElement(I18nProvider,{locale:'uk'},React.createElement(PublicAccountContext.Provider,{value:{status:'signed-in',user,email:'test@example.com'}},React.createElement(LoginCard)))))))
    await act(async()=>{for(const [id,value]of [['email','test@example.com'],['password','valid-password']]){const input=document.getElementById(id);Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype,'value').set.call(input,value);input.dispatchEvent(new dom.window.Event('input',{bubbles:true}));input.dispatchEvent(new dom.window.Event('change',{bubbles:true}))}})
    await act(async()=>{document.querySelector('form').dispatchEvent(new dom.window.Event('submit',{bubbles:true,cancelable:true}));await new Promise(resolve=>setTimeout(resolve,20))})
    assert.ok(document.querySelector('input[inputmode="numeric"]'),'the inline MFA challenge remains mounted after the first factor')
    assert.ok(!document.body.textContent.includes('Ви вже увійшли як'),'a pending second factor must not be presented as a completed sign-in')
    const state='s'.repeat(43)
    dom.window.__LUMYN_DESKTOP__={port:49152,state};dom.window.chrome={webview:{postMessage(){}}}
    dom.window.history.replaceState(null,'','/auth/desktop#state='+state+'&code=12345678-1234-1234-1234-123456789012')
    const {DesktopComplete}=await import('../src/components/auth/desktop-complete.tsx')
    await act(async()=>{root.render(React.createElement(StrictMode,null,React.createElement(DesktopComplete)));await new Promise(resolve=>setTimeout(resolve,15))})
    await act(async()=>{await new Promise(resolve=>setTimeout(resolve,15))})
    assert.equal(exchanges,1,'Strict Mode must not lose the code or exchange it twice')
    assert.equal(dom.window.location.hash,'','the one-time code is removed from the address')
    assert.ok(document.body.textContent.includes('застаріло'))
  }finally{
    if(root)await act(async()=>root.unmount())
    if(oldModule)require.cache[id]=oldModule;else delete require.cache[id]
    if(oldGuard)require.cache[serverOnlyId]=oldGuard;else delete require.cache[serverOnlyId]
    dom.window.close();for(const [name,descriptor]of previous){if(descriptor)Object.defineProperty(globalThis,name,descriptor);else delete globalThis[name]}
  }
})

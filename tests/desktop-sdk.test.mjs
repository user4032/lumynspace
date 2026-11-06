import test from 'node:test'
import assert from 'node:assert/strict'
import {JSDOM} from 'jsdom'

test('the real Supabase browser SDK does not auto-consume a native callback fragment before the manual exchange',async()=>{
  const dom=new JSDOM('',{url:'https://lumyn.space/auth/desktop#code=12345678-1234-1234-1234-123456789012&state='+'s'.repeat(43)})
  const previous=new Map(),env={url:process.env.NEXT_PUBLIC_SUPABASE_URL,key:process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY}
  const expose=(name,value)=>{previous.set(name,Object.getOwnPropertyDescriptor(globalThis,name));Object.defineProperty(globalThis,name,{configurable:true,writable:true,value})}
  const requests=[];let client
  try{
    for(const name of ['window','document','navigator','localStorage','sessionStorage'])expose(name,name==='window'?dom.window:dom.window[name])
    expose('BroadcastChannel',undefined)
    expose('fetch',async(input,options)=>{requests.push({url:String(input),body:options?.body});return new Response(JSON.stringify({error:'invalid_grant',error_description:'fixture response'}),{status:400,headers:{'Content-Type':'application/json'}})})
    process.env.NEXT_PUBLIC_SUPABASE_URL='https://sdk.supabase.co';process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY='fixture-public-key'
    document.cookie='sb-sdk-auth-token-code-verifier='+encodeURIComponent(JSON.stringify('v'.repeat(64)))+'; Path=/'
    const {getSupabaseBrowserClient}=await import('../src/lib/supabase/client.ts')
    client=getSupabaseBrowserClient()
    await client.auth.getSession()
    assert.equal(requests.length,0,'SDK initialization must leave the fragment code untouched')
    await client.auth.exchangeCodeForSession('12345678-1234-1234-1234-123456789012')
    assert.equal(requests.filter(request=>request.url.includes('/token?grant_type=pkce')).length,1,'only the explicit completion page exchanges the code')
    assert.equal(JSON.parse(requests[0].body).code_verifier,'v'.repeat(64))
  }finally{
    if(client)await client.auth.stopAutoRefresh()
    dom.window.close();for(const[name,descriptor]of previous){if(descriptor)Object.defineProperty(globalThis,name,descriptor);else delete globalThis[name]}
    if(env.url===undefined)delete process.env.NEXT_PUBLIC_SUPABASE_URL;else process.env.NEXT_PUBLIC_SUPABASE_URL=env.url
    if(env.key===undefined)delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;else process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY=env.key
  }
})

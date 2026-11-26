import assert from 'node:assert/strict'
import test from 'node:test'
import Module,{createRequire} from 'node:module'

test('proxy gates unfinished accounts and keeps onboarding redirect-free',async()=>{
 const require=createRequire(import.meta.url),originals=new Map()
 const mock=(name,exports)=>{const path=require.resolve(name);originals.set(path,require.cache[path]);const stub=new Module(path);stub.exports=exports;stub.loaded=true;require.cache[path]=stub}
 let signedIn=true,active=true,onboardedAt=null,username='alice',profileError=null,profileCalls=0
 const client={
  auth:{getClaims:async()=>({data:signedIn?{claims:{sub:'owner'}}:null}),signOut:async()=>({error:null})},
  rpc:async name=>name==='my_session_status'?{data:active,error:null}:{data:null,error:null},
  from:table=>{
   assert.equal(table,'profiles')
   return {select:()=>({eq:()=>({maybeSingle:async()=>{
    profileCalls++
    return profileError?{data:null,error:profileError}:{data:{onboarded_at:onboardedAt,username},error:null}
   }})})}
  },
 }
 mock('../src/lib/env.ts',{isSupabaseConfigured:true,SUPABASE_URL:'https://staging.invalid',SUPABASE_ANON_KEY:'synthetic'})
 mock('@supabase/ssr',{createServerClient:()=>client})
 try{
  const {NextRequest}=await import('next/server'),{updateSession}=await import('../src/lib/supabase/proxy.ts')
  const target=async path=>{
   const response=await updateSession(new NextRequest('https://lumyn.invalid'+path))
   const location=response.headers.get('location')
   return location?new URL(location):null
  }
  for(const path of ['/','/settings','/post/123','/terms']){
   const redirect=await target(path)
   assert.equal(redirect?.pathname,'/onboarding')
  }
  assert.equal(profileCalls,4)
  for(const path of ['/onboarding','/onboarding/','/login','/welcome','/auth/callback?code=abc','/api/health','/_next/static/chunk.js','/favicon.ico','/avatar.png']){
   assert.equal(await target(path),null,path)
  }
  assert.equal(profileCalls,6,'only the two onboarding paths read the profile; auth, assets and APIs do not')

  onboardedAt='2026-01-01T00:00:00Z'
  assert.equal((await target('/onboarding'))?.pathname,'/alice')
  username=null
  assert.equal((await target('/onboarding'))?.pathname,'/')
  assert.equal(await target('/settings'),null)
  assert.equal(profileCalls,9)

  onboardedAt=null;profileError={message:'database down'}
  assert.equal((await target('/settings'))?.pathname,'/onboarding','unreadable profile falls back to onboarding')
  assert.equal(await target('/onboarding'),null,'the fallback target itself cannot loop')
  profileError=null;active=false
  const ended=await target('/settings')
  assert.equal(ended?.pathname,'/login')
  assert.equal(ended?.search,'?reason=session-ended')
  active=true;signedIn=false
  const guest=await target('/settings')
  assert.equal(guest?.pathname,'/login')
  assert.equal(guest?.search,'?next=%2Fsettings')
 }finally{for(const[path,value]of originals){if(value)require.cache[path]=value;else delete require.cache[path]}}
})

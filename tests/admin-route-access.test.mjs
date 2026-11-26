import test from 'node:test'
import assert from 'node:assert/strict'
import Module,{createRequire} from 'node:module'

test('admin routes fail closed before rendering for guests, non-admins, RPC errors and ended sessions',async()=>{
 const require=createRequire(import.meta.url),originals=new Map()
 const mock=(name,exports)=>{const path=require.resolve(name);originals.set(path,require.cache[path]);const stub=new Module(path);stub.exports=exports;stub.loaded=true;require.cache[path]=stub}
 let signedIn=false,admin=false,rpcError=false,active=true,adminCalls=0
 const profile={data:{onboarded_at:'2026-01-01T00:00:00Z',username:'owner'},error:null}
 const client={auth:{getClaims:async()=>({data:signedIn?{claims:{sub:'owner'}}:null}),signOut:async()=>({error:null})},rpc:async name=>name==='my_session_status'?{data:active,error:null}:(adminCalls++,{data:admin,error:rpcError?{message:'unavailable'}:null}),from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>profile})})})}
 mock('../src/lib/env.ts',{isSupabaseConfigured:true,SUPABASE_URL:'https://staging.invalid',SUPABASE_ANON_KEY:'synthetic'})
 mock('@supabase/ssr',{createServerClient:()=>client})
 try{
  const {NextRequest}=await import('next/server'),{updateSession}=await import('../src/lib/supabase/proxy.ts')
  const rewritten=await updateSession(new NextRequest('https://lumyn.invalid/404/not-found'))
  assert.equal(rewritten.headers.get('x-middleware-next'),'1')
  for(const path of ['/admin','/admin/users','/admin/report','/admin/support/ticket','/admin/accessories','/admin/anything','/ADMIN/reports']){
   const response=await updateSession(new NextRequest('https://lumyn.invalid'+path))
   const rewrite=new URL(response.headers.get('x-middleware-rewrite'))
   assert.equal(response.status,404);assert.equal(rewrite.protocol,'http:','rewrites use the internal HTTP listener');assert.equal(rewrite.pathname,'/404/not-found');assert.match(response.headers.get('cache-control'),/no-store/);assert.equal(response.headers.get('location'),null)
  }
  assert.equal(adminCalls,0)
  signedIn=true
  assert.equal((await updateSession(new NextRequest('https://lumyn.invalid/admin/users'))).status,404)
  admin=true;rpcError=true
  assert.equal((await updateSession(new NextRequest('https://lumyn.invalid/admin/users'))).status,404)
  rpcError=false
  assert.equal((await updateSession(new NextRequest('https://lumyn.invalid/admin/users'))).headers.get('x-middleware-next'),'1')
  active=false
  assert.equal((await updateSession(new NextRequest('https://lumyn.invalid/admin/users'))).status,404)
 }finally{for(const[path,value]of originals){if(value)require.cache[path]=value;else delete require.cache[path]}}
})

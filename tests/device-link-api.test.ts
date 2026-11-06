import test from "node:test"
import assert from "node:assert/strict"
import {createDeviceLinkHandler} from "../src/lib/device-link-api"
import {desktopExternalUrl} from "../src/lib/desktop-shell"
import {deviceLinkFromUrl} from "../src/lib/device-link-id"

test("device link API keeps the polling secret out of QR, requires explicit approval and derives the Auth recipient from the stored approver",async()=>{
  const origin="https://lumyn.space",user="00000000-0000-4000-8000-000000000001",calls:Record<string,string>[]=[],token="e".repeat(64)
  let approved=false,wrongUser=false,links=0
  const handle=createDeviceLinkHandler({origin,key:()=>"test-key",admin:()=>({
    service:async args=>{calls.push(args);return {error:null,data:args.p_action==="start"?{status:"pending",expires_at:new Date(Date.now()+180000).toISOString()}:args.p_action==="issue"?{status:"issued",token_hash:token}:approved?{status:"issuing",user_id:user}:{status:"pending"}}},
    user:async id=>{assert.equal(id,user);return {error:null,data:{user:{id,email:"stored@example.com",email_confirmed_at:new Date().toISOString()}}}},
    link:async email=>{assert.equal(email,"stored@example.com");links++;return {error:null,data:{user:{id:wrongUser?"other":user},properties:{hashed_token:token}}}},
  })})
  const request=(body:object,site=origin)=>new Request(`${origin}/api/auth/device-link`,{method:"POST",headers:{Origin:site,"Content-Type":"application/json","User-Agent":"Chrome/150 Windows NT 10.0","X-Real-IP":"192.0.2.1"},body:JSON.stringify(body)})
  assert.equal((await handle(request({action:"start"},"https://evil.example"))).status,403)
  assert.equal(calls.length,0)
  assert.equal((await handle(request({action:"start",padding:"x".repeat(3000)}))).status,400)
  assert.equal(calls.length,0,"oversized inputs cannot reach private storage")
  const response=await handle(request({action:"start"})),pair=await response.json()
  assert.equal(response.headers.get("Cache-Control"),"private, no-store")
  assert.ok(!pair.url.includes(pair.secret));assert.equal(new URL(pair.url).searchParams.get("id"),pair.id)
  assert.notEqual(calls[0].p_secret_hash,pair.secret);assert.equal(calls[0].p_secret_hash.length,64);assert.ok(!JSON.stringify(calls).includes("192.0.2.1"))
  assert.equal((await handle(request({action:"poll",id:pair.id,secret:"bad"}))).status,400)
  assert.equal((await(await handle(request({action:"poll",id:pair.id,secret:pair.secret}))).json()).status,"pending");assert.equal(links,0)
  approved=true
  const result=await(await handle(request({action:"poll",id:pair.id,secret:pair.secret,email:"attacker@example.com"}))).json()
  assert.equal(result.status,"approved");assert.equal(result.tokenHash,token);assert.equal(links,1)
  wrongUser=true;assert.equal((await handle(request({action:"poll",id:pair.id,secret:pair.secret}))).status,503)
})

test("desktop links keep private routes inside and QR scanners accept only their own HTTPS site",()=>{
  const origin="https://lumyn.space",id="00000000-0000-4000-8000-000000000001"
  assert.equal(desktopExternalUrl("/privacy#data",origin),origin+"/privacy#data")
  assert.equal(desktopExternalUrl("/messages?next=/privacy",origin),null)
  assert.equal(desktopExternalUrl("javascript:alert(1)",origin),null)
  assert.equal(desktopExternalUrl("https://evil:pass@example.com",origin),null)
  assert.equal(deviceLinkFromUrl(`${origin}/auth/device?id=${id}`,origin),`/auth/device?id=${id}`)
  assert.equal(deviceLinkFromUrl(`https://evil.example/auth/device?id=${id}`,origin),null)
  assert.equal(deviceLinkFromUrl(`${origin}/auth/device?id=not-a-request`,origin),null)
})

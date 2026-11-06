import test from "node:test"
import assert from "node:assert/strict"
import {readRecentLogin,rememberLogin,forgetRecentLogin,RECENT_LOGIN_KEY,soleLoginMethod} from "../src/lib/recent-login"

test("recent login stores only a removable profile hint and a successful method, expires after 30 days and tolerates blocked storage",()=>{
  const values=new Map<string,string>(),storage={getItem:(key:string)=>values.get(key)??null,setItem:(key:string,value:string)=>{values.set(key,value)},removeItem:(key:string)=>{values.delete(key)},clear:()=>values.clear(),key:()=>null,get length(){return values.size}} as Storage
  const account={id:"one",username:"builder",name:"Будівельник",email:"test@example.com",avatarUrl:"https://example.com/photo.png",password:"must-never-store",access_token:"must-never-store"}
  rememberLogin(account,"github",storage)
  const saved=readRecentLogin(storage)!
  assert.equal(saved.method,"github");assert.equal(saved.username,"builder")
  assert.ok(!values.get(RECENT_LOGIN_KEY)!.includes("must-never-store"))
  rememberLogin(account,null,storage)
  assert.equal(readRecentLogin(storage)?.method,"github")
  assert.equal(readRecentLogin(storage,Date.now()+31*86400000),null)
  values.set(RECENT_LOGIN_KEY,JSON.stringify({...saved,avatarUrl:"javascript:alert(1)"}))
  assert.equal(readRecentLogin(storage)?.avatarUrl,null)
  values.set(RECENT_LOGIN_KEY,JSON.stringify({...saved,avatarUrl:"https://db.test/storage/v1/object/sign/private/file?token=secret"}))
  assert.equal(readRecentLogin(storage)?.avatarUrl,null)
  forgetRecentLogin(storage);assert.equal(readRecentLogin(storage),null)
  const blocked={getItem(){throw new Error("blocked")},setItem(){throw new Error("blocked")},removeItem(){throw new Error("blocked")}} as unknown as Storage
  assert.doesNotThrow(()=>rememberLogin(account,"email",blocked));assert.doesNotThrow(()=>forgetRecentLogin(blocked));assert.equal(readRecentLogin(blocked),null)
  assert.equal(soleLoginMethod(["github"]),"github");assert.equal(soleLoginMethod(["email","google"]),null,"linked providers do not reveal which was last used");assert.equal(soleLoginMethod(["unknown"]),null)
})

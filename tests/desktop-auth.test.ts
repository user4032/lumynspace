import test from "node:test"
import assert from "node:assert/strict"
import {desktopCallbackUrl} from "../src/lib/desktop-auth"

test("desktop OAuth forwards only PKCE codes to a validated loopback port with nonce and a local return path",()=>{
  const valid=new URLSearchParams({desktop_port:"49152",desktop_state:"a".repeat(43),code:"12345678-1234-1234-1234-123456789012",next:"/messages/thread"})
  const result=new URL(desktopCallbackUrl(valid)!)
  assert.equal(result.origin,"http://127.0.0.1:49152");assert.equal(result.pathname,"/auth/callback");assert.equal(result.searchParams.get("next"),"/messages/thread")
  assert.ok(!result.href.includes("access_token"));assert.ok(!result.href.includes("refresh_token"))
  for(const port of ["80","65536","49152@evil.test","49152/evil","49152\r\nLocation:https://evil.test"]){const input=new URLSearchParams(valid);input.set("desktop_port",port);assert.equal(desktopCallbackUrl(input),null)}
  const forged=new URLSearchParams(valid);forged.set("desktop_state","short");assert.equal(desktopCallbackUrl(forged),null)
  const external=new URLSearchParams(valid);external.set("next","//evil.test");assert.equal(new URL(desktopCallbackUrl(external)!).searchParams.get("next"),"/")
  const denied=new URLSearchParams(valid);denied.delete("code");assert.equal(new URL(desktopCallbackUrl(denied)!).searchParams.get("error"),"auth_failed")
})

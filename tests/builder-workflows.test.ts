import test from "node:test"
import assert from "node:assert/strict"
import { chronologicalPage } from "../src/lib/feed-page"
import { formatBuilderPost,projectInput } from "../src/lib/builders"

test("following-project pagination never advances beyond an undisplayed source row",()=>{
  const row=(n:number)=>({id:String(n),created_at:new Date(1_000_000+n*1000).toISOString()})
  const page=chronologicalPage([[row(10),row(9),row(8)],[row(7),row(6)],[row(10),row(5)]],3)
  assert.deepEqual(page.rows.map(row=>row.id),["10","9","8"])
  assert.equal(page.before,row(8).created_at)
  assert.equal(page.overflow,true)
})
test("builder formats preserve text and project links reject executable URLs and credentials",()=>{
  assert.equal(formatBuilderPost(formatBuilderPost("My work","help"),"release"),"Реліз\n\nMy work")
  for (const demo_url of ["javascript:alert(1)","data:text/html,x","https://user:secret@example.com/"])
    assert.throws(()=>projectInput({title:"Work",description:"",demo_url,repository_url:""}))
  assert.equal(projectInput({title:" Work ",description:"",demo_url:"https://example.com/",repository_url:""}).title,"Work")
})

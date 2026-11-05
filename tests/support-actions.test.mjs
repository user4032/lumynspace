import test from 'node:test'
import assert from 'node:assert/strict'
import Module, { createRequire } from 'node:module'

test('support actions authorize every entry, derive the recipient from the ticket and retry a saved reply without sending twice', async () => {
  const require = createRequire(import.meta.url)
  const originals = new Map()
  const mock = (name,exports) => {
    const path = require.resolve(name)
    originals.set(path,require.cache[path])
    const stub = new Module(path); stub.exports = exports; stub.loaded = true; require.cache[path] = stub
  }
  const ticketId = '00000000-0000-4000-8000-000000000001', replyId = '00000000-0000-4000-8000-000000000002'
  const ticket = {id:ticketId,email:'requester@example.com',subject:'Питання',message:'Потрібна допомога з відео.',status:'open',attachments:[],ready:true}
  let allowed = true, authorizations = 0, sent = 0, providerAvailable = true, historyAvailable = true
  const replies = new Map(), payloads = [], paths = []
  function client() {
    return {
      from(table) {
        let operation = 'select', values, filters = []
        const query = {
          select() { return query }, eq(key,value) { filters.push([key,value]); return query }, neq() { return query },
          insert(value) { operation='insert'; values=value; return query }, update(value) { operation='update'; values=value; return query },
          single() { return query }, maybeSingle() { return query },
          then(resolve,reject) {
            return Promise.resolve().then(() => {
              if(table==='support_tickets') {
                if(operation==='update') Object.assign(ticket,values)
                return { data: filters.some(([key,value])=>key==='id' && value!==ticket.id) ? null : ticket,error:null }
              }
              const id = filters.find(([key])=>key==='id')?.[1] ?? values?.id
              if(operation==='insert') {
                if(replies.has(id) || [...replies.values()].some(reply=>reply.state==='pending')) return {data:null,error:{code:'23505'}}
                replies.set(id,{...values,state:'pending',created_at:new Date().toISOString()})
              }
              if(operation==='update') {
                if(!historyAvailable) return {data:null,error:{code:'unavailable'}}
                Object.assign(replies.get(id),values)
              }
              return {data:replies.get(id)??null,error:null}
            }).then(resolve,reject)
          },
        }
        return query
      },
      storage:{from:()=>({createSignedUrl:async path=>{paths.push(path);return{data:{signedUrl:'https://storage.invalid/private'},error:null}}})},
    }
  }
  const originalFetch = globalThis.fetch
  const oldEnv = Object.fromEntries(['SUPPORT_TO','RESEND_API_KEY'].map(key=>[key,process.env[key]]))
  try {
    mock('server-only',{})
    mock('../src/lib/admin.ts',{requireAdmin:async()=>{authorizations++;if(!allowed)throw Error('forbidden');return{supabase:client(),userId:'admin'}}})
    mock('../src/lib/supabase/admin.ts',{getSupabaseAdminClient:()=>client()})
    mock('next/cache',{revalidatePath(){}})
    process.env.SUPPORT_TO='owner@example.com';process.env.RESEND_API_KEY='fake-key'
    globalThis.fetch=async (_url,options)=>{sent++;payloads.push(options.body);return providerAvailable?Response.json({id:'mail-id'}):new Response(null,{status:503})}
    const {replyToSupport,setSupportStatus,openSupportAttachment}=require('../src/lib/actions/support.ts')
    allowed=false
    for(const action of [()=>replyToSupport(ticketId,replyId,'Відповідь'),()=>setSupportStatus(ticketId,'closed'),()=>openSupportAttachment(ticketId,0)]) await assert.rejects(action,/forbidden/)
    assert.equal(sent,0);assert.equal(replies.size,0)
    allowed=true
    providerAvailable=false
    assert.equal((await replyToSupport(ticketId,replyId,'Вітаю! Уже виправляємо.')).ok,false)
    assert.equal(replies.size,1)
    assert.deepEqual(JSON.parse(payloads[0]).to,['requester@example.com'])
    assert.equal((await replyToSupport(ticketId,replyId,'Інший текст')).ok,false)
    assert.equal(sent,1)
    providerAvailable=true;historyAvailable=false
    assert.equal((await replyToSupport(ticketId,replyId,'Вітаю! Уже виправляємо.')).ok,false)
    historyAvailable=true
    assert.equal((await replyToSupport(ticketId,replyId,'Вітаю! Уже виправляємо.')).ok,true)
    assert.equal(payloads[0],payloads[1]);assert.equal(payloads[1],payloads[2])
    const calls=sent
    assert.equal((await replyToSupport(ticketId,replyId,'Вітаю! Уже виправляємо.')).ok,true)
    assert.equal(sent,calls,'already sent replies never call the provider again')
    assert.equal(ticket.status,'replied')
    assert.equal((await openSupportAttachment(ticketId,0)).error,'Вкладення не знайдено.')
    assert.deepEqual(paths,[])
    ticket.attachments=[{path:`${ticketId}/0.png`,filename:'screen.png',mime:'image/png',size:10}]
    assert.ok((await openSupportAttachment(ticketId,0)).url)
    assert.deepEqual(paths,[`${ticketId}/0.png`])
    assert.ok(authorizations>=10)
    assert.equal((await setSupportStatus(ticketId,'closed')).ok,true)
    assert.equal((await replyToSupport(ticketId,'00000000-0000-4000-8000-000000000003','Ще відповідь')).ok,false)
    assert.equal(sent,calls)
  } finally {
    globalThis.fetch=originalFetch
    for(const [key,value] of Object.entries(oldEnv)) if(value===undefined)delete process.env[key];else process.env[key]=value
    for(const [path,value] of originals) if(value)require.cache[path]=value;else delete require.cache[path]
  }
})

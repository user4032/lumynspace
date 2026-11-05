import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import vm from 'node:vm'
import * as core from '../public/media-cache-core.mjs'

class MemoryStorage {
  stores=new Map()
  async keys(){return [...this.stores.keys()]}
  async delete(name){return this.stores.delete(name)}
  async open(name){
    if(!this.stores.has(name))this.stores.set(name,new Map())
    const store=this.stores.get(name),url=key=>typeof key==='string'?key:key.url
    return {keys:async()=>[...store.keys()].map(key=>new Request(key)),match:async key=>store.get(url(key))?.clone(),put:async(key,response)=>{store.set(url(key),response.clone())},delete:async key=>store.delete(url(key))}
  }
}
const origin='https://lumyn.test'
const key=name=>`${origin}/__lumyn_media_cache/${name}`

test('media cache reuses full bytes and serves valid byte ranges without exposing metadata',async()=>{
  const storage=new MemoryStorage()
  assert.equal(await core.putMedia('public',key('a'),new Response('abcdefghij',{headers:{'content-type':'video/mp4','content-encoding':'gzip'}}),{name:'Відео.mp4'},()=>true,storage),true)
  const full=await core.getMedia('public',key('a'),new Headers(),storage)
  assert.equal(await full.text(),'abcdefghij')
  assert.equal(full.headers.get('content-encoding'),null)
  assert.equal(full.headers.get('x-lumyn-name'),null)
  for(const [range,body,contentRange] of [['bytes=2-4','cde','bytes 2-4/10'],['bytes=-3','hij','bytes 7-9/10'],['bytes=8-','ij','bytes 8-9/10']]){
    const result=await core.getMedia('public',key('a'),new Headers({range}),storage)
    assert.equal(result.status,206);assert.equal(result.headers.get('content-range'),contentRange);assert.equal(await result.text(),body)
  }
  assert.equal((await core.getMedia('public',key('a'),new Headers({range:'bytes=20-30'}),storage)).status,416)
  assert.equal(await core.getMedia('public',key('a'),new Headers({range:'bytes=0-1,3-4'}),storage),null)
})

test('cache groups media, isolates owners and clears only selected items/categories',async()=>{
  const storage=new MemoryStorage()
  for(const [scope,name,type] of [['public','photo','image/png'],['user-a','video','video/mp4'],['user-a','audio','audio/ogg'],['user-a','doc','application/pdf'],['user-b','secret','image/png']])await core.putMedia(scope,key(name),new Response(name,{headers:{'content-type':type}}),{name},()=>true,storage)
  const visible=await core.listMedia(['public','user-a'],storage)
  assert.equal(visible.length,4);assert.deepEqual(new Set(visible.map(item=>item.kind)),new Set(core.MEDIA_KINDS))
  assert.equal(await core.clearMedia(['public','user-a'],{ids:[visible.find(item=>item.name==='audio').id]},storage),1)
  assert.equal(await core.clearMedia(['public','user-a'],{kinds:['photos']},storage),1)
  assert.equal((await core.listMedia(['user-b'],storage)).length,1)
  assert.equal(await core.clearMedia(['public','user-a'],{},storage),2)
  assert.equal((await core.listMedia(['user-b'],storage)).length,1)
  assert.notEqual(await core.mediaKey('chat-files/path','user-a',origin),await core.mediaKey('chat-files/path','user-b',origin))
})

test('cache rejects documents, partial and oversized responses, expires copies and cancels stale writes',async()=>{
  const storage=new MemoryStorage()
  for(const response of [new Response('<html/>',{headers:{'content-type':'text/html'}}),new Response('code',{headers:{'content-type':'application/javascript'}}),new Response('part',{status:206}),new Response('large',{headers:{'content-length':String(core.MAX_FILE_BYTES+1)}})])assert.equal(await core.putMedia('public',key('bad'),response,{},()=>true,storage),false)
  let current=true
  const cache=await storage.open(core.CACHE_PREFIX+'user-a'),originalPut=cache.put
  const delayedStorage={keys:()=>storage.keys(),open:async name=>name===core.CACHE_PREFIX+'user-a'?{...cache,put:async(...args)=>{await originalPut(...args);current=false}}:storage.open(name)}
  assert.equal(await core.putMedia('user-a',key('pending'),new Response('private'),{},()=>current,delayedStorage),false)
  assert.equal(await cache.match(key('pending')),undefined)
  await cache.put(key('old'),new Response('old',{headers:{'x-lumyn-size':'3','x-lumyn-created':String(Date.now()-core.MAX_AGE_MS-1),'x-lumyn-kind':'files'}}))
  assert.deepEqual(await core.listMedia(['user-a'],storage),[])
  assert.equal(core.cacheScope('../other'),null)
  let cancelled=false
  const streamed={status:200,type:'basic',headers:new Headers(),body:{getReader:()=>({read:async()=>({done:false,value:{length:core.MAX_FILE_BYTES+1}}),cancel:async()=>{cancelled=true},releaseLock(){}})}}
  assert.equal(await core.putMedia('public',key('too-big-stream'),streamed,{},()=>true,storage),false)
  assert.equal(cancelled,true,'stream size limit also works without Content-Length')
})

test('total cache quota evicts oldest copies rather than allowing unbounded storage',async()=>{
  const storage=new MemoryStorage(),cache=await storage.open(core.CACHE_PREFIX+'public')
  for(let index=0;index<5;index++)await cache.put(key(String(index)),new Response('x',{headers:{'x-lumyn-size':String(core.MAX_FILE_BYTES),'x-lumyn-created':String(Date.now()-1000+index),'x-lumyn-kind':'files'}}))
  await core.trimMedia(storage)
  assert.equal(await cache.match(key('0')),undefined)
  assert.equal((await core.listMedia(['public'],storage)).reduce((sum,item)=>sum+item.size,0),core.MAX_CACHE_BYTES)
})

async function workerHarness(){
  const storage=new MemoryStorage(),handlers={},requests=[],messages=[]
  const clients=new Map([['a',{id:'a',postMessage:value=>messages.push(value)}],['b',{id:'b',postMessage:value=>messages.push(value)}]])
  const scope={location:new URL(origin),clients:{get:async id=>clients.get(id),matchAll:async()=>[...clients.values()]},addEventListener:(type,handler)=>{handlers[type]=handler},skipWaiting(){}}
  const sandbox={...core,self:scope,caches:storage,URL,Request,Response,Headers,Map,Set,MessageChannel,setTimeout,clearTimeout,Date,decodeURIComponent,encodeURIComponent,fetch:async request=>{requests.push(typeof request==='string'?request:request.url);return new Response('private-bytes',{headers:{'content-type':'image/png'}})},console}
  sandbox.listMedia=scopes=>core.listMedia(scopes,storage)
  sandbox.clearMedia=(scopes,options)=>core.clearMedia(scopes,options,storage)
  sandbox.getMedia=(scope,key,headers)=>core.getMedia(scope,key,headers,storage)
  sandbox.putMedia=(scope,key,response,details,current)=>core.putMedia(scope,key,response,details,current,storage)
  const source=(await readFile(new URL('../public/sw.js',import.meta.url),'utf8')).replace(/^import[^\n]*\n/,'')
  vm.runInNewContext(source,sandbox)
  const send=async(id,data)=>{const pending=[];let answer;handlers.message({source:{id},data,ports:[{postMessage:value=>{answer=value}}],waitUntil:promise=>pending.push(promise)});await Promise.all(pending);return answer}
  const fetchMedia=async(id,url,headers={})=>{const pending=[];let response;handlers.fetch({clientId:id,request:new Request(url,{headers}),respondWith:promise=>{response=promise},waitUntil:promise=>pending.push(promise)});if(!response)return null;const value=await response;await Promise.all(pending);return value}
  return {send,fetchMedia,storage,requests,messages}
}

test('worker needs fresh per-client signed-file authorization; logout clears private bytes and new tokens reuse a stable identity',async()=>{
  const h=await workerHarness(),url='https://db.test/storage/v1/object/sign/chat-files/thread/photo.png?token=one'
  await h.send('a',{type:'LUMYN_CACHE_SESSION',owner:'alice',sessionId:'session-a',verifiedAt:Date.now()})
  await h.send('a',{type:'LUMYN_CACHE_AUTHORIZE',owner:'bob',items:[{url,identity:'chat-files/thread/photo',expiresAt:Date.now()+60000}]})
  assert.equal((await h.send('a',{type:'LUMYN_CACHE_LIST'})).entries.length,0)
  await h.send('a',{type:'LUMYN_CACHE_AUTHORIZE',owner:'alice',items:[{url,identity:'chat-files/thread/photo',name:'Фото',expiresAt:Date.now()+60000}]})
  assert.equal(await (await h.fetchMedia('a',url)).text(),'private-bytes')
  assert.equal(h.requests.length,1)
  const next=url.replace('one','two')
  await h.send('a',{type:'LUMYN_CACHE_AUTHORIZE',owner:'alice',items:[{url:next,identity:'chat-files/thread/photo',expiresAt:Date.now()+60000}]})
  assert.equal(await (await h.fetchMedia('a',next,{range:'bytes=0-6'})).text(),'private')
  assert.equal(h.requests.length,1,'no second network download with a newly authorized signed URL')
  assert.equal((await h.send('b',{type:'LUMYN_CACHE_LIST'})).entries.length,0,'other window cannot list private entries')
  const metadata=(await h.send('a',{type:'LUMYN_CACHE_LIST'})).entries
  assert.ok(!JSON.stringify(metadata).includes('token='))
  const before=h.messages.length
  await h.send('a',{type:'LUMYN_CACHE_SESSION',owner:'alice',sessionId:'session-a',verifiedAt:Date.now()})
  assert.equal(h.messages.length,before,'refresh does not cause an infinite cache-list notification loop')
  await h.send('a',{type:'LUMYN_CACHE_SESSION'})
  assert.ok(!(await h.storage.keys()).includes(core.CACHE_PREFIX+'user-alice'))
  assert.equal(await (await h.fetchMedia('a',url)).text(),'private-bytes')
  assert.equal(h.requests.length,2,'logged-out client must go through the network permission check')
  assert.equal((await core.listMedia(['user-alice'],h.storage)).length,0,'unapproved response is not cached')
})

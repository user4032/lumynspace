import {CACHE_PREFIX,PUBLIC_SCOPE,cacheScope,mediaKey,getMedia,putMedia,listMedia,clearMedia,MAX_CACHE_BYTES,MAX_AGE_MS} from './media-cache-core.mjs'

const sessions = new Map()
let cacheEpoch = 0
const storing = new Map()
let prefetching = false

function normalizedUrl(value) {
  const url = new URL(value)
  url.hash=''
  url.searchParams.delete('download')
  return url.href
}
function publicMedia(url) {
  if (url.origin === self.location.origin) {
    if (url.pathname === '/_next/image') {
      const source = new URL(url.searchParams.get('url') || '/',self.location.origin)
      return !source.pathname.includes('/object/sign/') && !source.pathname.startsWith('/api/')
    }
    return !url.pathname.startsWith('/api/') && !url.pathname.startsWith('/_next/') && /\.(png|jpe?g|gif|webp|avif|svg|mp4|webm|mp3|m4a|ogg|wav|pdf)$/i.test(url.pathname)
  }
  return url.protocol === 'https:' && url.pathname.startsWith('/storage/v1/object/public/')
}
function descriptor(url, clientId) {
  const session = sessions.get(clientId)
  const approved = session && Date.now()-session.verifiedAt < 90000 ? session.urls.get(normalizedUrl(url.href)) : null
  if (approved && approved.expires > Date.now()) return { scope:cacheScope(session.owner), identity:approved.identity, name:approved.name, kind:approved.kind, session }
  if (publicMedia(url)) {const stable=new URL(url.href);stable.hash='';return {scope:PUBLIC_SCOPE, identity:stable.href, name:decodeURIComponent(url.pathname.split('/').pop() || 'Фото')}}
  return null
}
function approve(session,items) {
  for(const item of items.slice(0,500)) {
    if(typeof item.url!=='string'||typeof item.identity!=='string')continue
    const url=new URL(item.url),expires=Math.min(Number(item.expiresAt)||0,Date.now()+240000)
    if(url.protocol!=='https:'||!url.pathname.includes('/storage/v1/object/sign/chat-files/')||expires<=Date.now())continue
    session.urls.set(normalizedUrl(item.url),{identity:item.identity,name:typeof item.name==='string'?item.name:'Вкладення',kind:item.kind,expires})
    if(session.urls.size>1000)session.urls.delete(session.urls.keys().next().value)
  }
}
async function recover(clientId) {
  const client=await self.clients.get(clientId)
  if(!client)return
  const response=await new Promise(resolve=>{
    const channel=new MessageChannel(),timeout=setTimeout(()=>{channel.port1.close();resolve(null)},500)
    channel.port1.onmessage=event=>{clearTimeout(timeout);channel.port1.close();resolve(event.data)}
    client.postMessage({type:'LUMYN_CACHE_NEED_AUTH'},[channel.port2])
  })
  if(response&&cacheScope(response.owner)&&typeof response.sessionId==='string'&&Date.now()-response.verifiedAt<90000&&Array.isArray(response.items)) {
    const existing=sessions.get(clientId)
    const session=existing?.owner===response.owner&&existing?.sessionId===response.sessionId?existing:{owner:response.owner,sessionId:response.sessionId,verifiedAt:response.verifiedAt,urls:new Map()}
    approve(session,response.items);sessions.set(clientId,session)
  }
}
async function changed() {
  const windows = await self.clients.matchAll({type:'window'})
  for (const client of windows) client.postMessage({type:'LUMYN_CACHE_CHANGED'})
}
async function storeCopy(details, key, response, epoch, clientId) {
  const id = details.scope + key
  if (storing.has(id)) return storing.get(id)
  const operation = putMedia(details.scope,key,response,details,()=>epoch === cacheEpoch && (!details.session || sessions.get(clientId) === details.session))
    .then(saved=>{if(saved)return changed()}).catch(()=>{})
  storing.set(id,operation)
  try { await operation } finally { storing.delete(id) }
}
self.addEventListener('message',event=>{
  const message=event.data,clientId=event.source?.id
  if (!clientId || !message || typeof message.type!=='string') return
  const reply=value=>event.ports?.[0]?.postMessage(value)
  event.waitUntil((async()=>{
    try {
      if(message.type==='LUMYN_CACHE_SESSION') {
        const previous=sessions.get(clientId)
        let identityChanged=false
        if(!message.owner || !cacheScope(message.owner) || typeof message.sessionId!=='string') {
          if(previous){sessions.delete(clientId);cacheEpoch++;identityChanged=true;await caches.delete(CACHE_PREFIX+cacheScope(previous.owner))}
        } else if(previous?.owner!==message.owner || previous?.sessionId!==message.sessionId) {
          sessions.set(clientId,{owner:message.owner,sessionId:message.sessionId,urls:new Map(),verifiedAt:Number(message.verifiedAt)||0})
          identityChanged=true
          if(previous && previous.owner!==message.owner) {cacheEpoch++;await caches.delete(CACHE_PREFIX+cacheScope(previous.owner))}
        } else previous.verifiedAt=Number(message.verifiedAt)||0
        if(identityChanged)await changed();reply({ok:true});return
      }
      if(message.type==='LUMYN_CACHE_AUTHORIZE') {
        const session=sessions.get(clientId)
        if(session?.owner===message.owner && Array.isArray(message.items))approve(session,message.items)
        reply({ok:true});return
      }
      if(message.type==='LUMYN_CACHE_PREFETCH') {
        if(prefetching || typeof message.url!=='string')return
        const url=new URL(message.url),details=descriptor(url,clientId)
        if(!details?.scope)return
        const key=await mediaKey(details.identity,details.scope,self.location.origin)
        if(await getMedia(details.scope,key))return
        const epoch=cacheEpoch;prefetching=true
        try { const response=await fetch(url.href,{mode:'cors',credentials:url.origin===self.location.origin?'same-origin':'omit'});await storeCopy(details,key,response,epoch,clientId) }
        finally {prefetching=false}
        return
      }
      const session=sessions.get(clientId),scopes=[PUBLIC_SCOPE,...(session?[cacheScope(session.owner)]:[])]
      if(message.type==='LUMYN_CACHE_LIST')reply({ok:true,entries:await listMedia(scopes),limit:MAX_CACHE_BYTES,maxAge:MAX_AGE_MS})
      if(message.type==='LUMYN_CACHE_CLEAR') {
        cacheEpoch++
        const ids=Array.isArray(message.ids)?message.ids.filter(value=>typeof value==='string').slice(0,10000):undefined
        const kinds=Array.isArray(message.kinds)?message.kinds:undefined
        const count=await clearMedia(scopes,{ids,kinds});await changed();reply({ok:true,count})
      }
    }catch {reply({ok:false,error:'Не вдалося оновити кеш.'})}
  })())
})
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET'||!event.clientId)return
  let url,details
  try {url=new URL(event.request.url);details=descriptor(url,event.clientId)}catch{return}
  if(!details?.scope&&!url.pathname.includes('/storage/v1/object/sign/chat-files/'))return
  const epoch=cacheEpoch
  event.respondWith((async()=>{
    if(!details?.scope){await recover(event.clientId);details=descriptor(url,event.clientId)}
    if(!details?.scope)return fetch(event.request)
    const key=await mediaKey(details.identity,details.scope,self.location.origin)
    const hit=await getMedia(details.scope,key,event.request.headers).catch(()=>null)
    if(details.session && sessions.get(event.clientId)!==details.session)return Response.error()
    if(hit) {
      if(url.searchParams.has('download')) {const headers=new Headers(hit.headers);headers.set('content-disposition',`attachment; filename*=UTF-8''${encodeURIComponent(url.searchParams.get('download') || details.name || 'file')}`);return new Response(hit.body,{status:hit.status,headers})}
      return hit
    }
    let response
    try {response=await fetch(url.origin===self.location.origin?event.request:new Request(url.href,{headers:event.request.headers,mode:'cors',credentials:'omit'}))}
    catch {response=await fetch(event.request)}
    if(response.status===200 && response.type!=='opaque')event.waitUntil(storeCopy(details,key,response.clone(),epoch,event.clientId))
    else if(response.status===200 && response.type==='opaque')event.waitUntil((async()=>{try{const readable=await fetch(url.href,{mode:'cors',credentials:'omit'});await storeCopy(details,key,readable,epoch,event.clientId)}catch{}})())
    return response
  })())
})

self.addEventListener("install", () => self.skipWaiting())

self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()))

self.addEventListener("push", (event) => {
  let data = {}
  try {
    data = event.data ? event.data.json() : {}
  } catch {
    data = {}
  }
  event.waitUntil(
    self.registration.showNotification(data.title || "Lumyn", {
      body: data.body || "",
      icon: "/icon-192.png",
      badge: "/icon-96.png",
      tag: data.tag || "lumyn",
      data: { url: data.url || "/" },
    })
  )
})

self.addEventListener("notificationclick", (event) => {
  event.notification.close()
  const url = (event.notification.data && event.notification.data.url) || "/"
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true })
      for (const w of windows) {
        if ("focus" in w) {
          if ("navigate" in w) await w.navigate(url)
          return w.focus()
        }
      }
      return self.clients.openWindow(url)
    })()
  )
})

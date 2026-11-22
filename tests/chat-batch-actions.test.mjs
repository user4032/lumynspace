import test from 'node:test'
import assert from 'node:assert/strict'
import Module,{createRequire} from 'node:module'

test('batch message actions enforce source/target membership and expected identity, preserve private attachment paths and replay only failed copies',async()=>{
  const require=createRequire(import.meta.url),replaced=[]
  const stub=(name,exports)=>{const id=require.resolve(name);replaced.push([id,require.cache[id]]);const m=new Module(id);m.exports=exports;m.loaded=true;require.cache[id]=m}
  const uuid=n=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`
  const me=uuid(1),other=uuid(2),source=uuid(10),target=uuid(11),outside=uuid(12),first=uuid(20),second=uuid(21),foreign=uuid(22)
  const rows=[{id:first,conversation_id:source,sender_id:other,created_at:'2026-01-01T12:00:00Z',content:'first',attachments:[{kind:'image',path:`${source}/${other}/photo.jpg`,name:'photo.jpg',mime:'image/jpeg',size:12}]},{id:second,conversation_id:source,sender_id:me,created_at:'2026-01-01T12:01:00Z',content:'second',attachments:[]},{id:foreign,conversation_id:outside,sender_id:other,created_at:'2026-01-01T12:02:00Z',content:'foreign',attachments:[]}]
  const destination=new Map(),copies=[],sent=[],deleted=[];let allowed=true,failSecond=true,queries=0
  const client={auth:{getClaims:async()=>({data:{claims:{sub:me}}})},storage:{from:bucket=>({copy:async(from,to)=>{copies.push({bucket,from,to});return{error:null}}})},from(table){
    const filters=[];let columns='*',ids=[]
    const q={select:v=>{columns=v;return q},eq:(k,v)=>{filters.push([k,v]);return q},in:(_k,v)=>{ids=v;return q},order:()=>q,maybeSingle:()=>q,then:(resolve,reject)=>Promise.resolve().then(()=>{
      queries++;const conv=filters.find(([k])=>k==='conversation_id')?.[1]
      if(table==='conversation_members')return{data:allowed&&[source,target].includes(conv)?{conversation_id:conv}:null,error:null}
      if(table==='conversations')return{data:{is_group:false,created_by:me},error:null}
      if(columns==='id'&&conv===target)return{data:[...destination.values()].filter(row=>ids.includes(row.id)),error:null}
      return{data:rows.filter(row=>row.conversation_id===conv&&ids.includes(row.id)),error:null}
    }).then(resolve,reject)};return q
  }}
  try{
    stub('server-only',{});stub('../src/lib/supabase/server.ts',{getSupabaseServerClient:async()=>client})
    stub('../src/lib/actions/social.ts',{sendMessage:async(conv,content,attachments,_reply,_story,id,owner)=>{sent.push({conv,content,attachments,id,owner});if(content==='second'&&failSecond)return{ok:false,error:'fixture temporary failure'};destination.set(id,{id,content});return{ok:true,data:id}},deleteMessage:async id=>{deleted.push(id);return{ok:true}}})
    const {forwardSelectedMessages,deleteSelectedMessages}=require('../src/lib/actions/chat-tools.ts')
    const requests={[first]:uuid(100),[second]:uuid(101),[foreign]:uuid(102)}
    assert.equal((await forwardSelectedMessages(source,[first],target,requests,other)).ok,false);assert.equal(copies.length,0)
    const before=queries;assert.equal((await deleteSelectedMessages(source,Array(21).fill(first),me)).ok,false);assert.equal(queries,before)
    allowed=false;assert.equal((await forwardSelectedMessages(source,[first],target,requests,me)).ok,false);allowed=true
    assert.equal((await forwardSelectedMessages(source,[first],outside,requests,me)).ok,false);assert.equal(copies.length,0)
    const result=await forwardSelectedMessages(source,[second,first],target,requests,me)
    assert.equal(result.ok,true);assert.deepEqual(result.data.completed,[first]);assert.equal(result.data.failed[0].id,second)
    assert.deepEqual(sent.map(row=>row.content),['first','second'],'forward preserves source chronology, not checkbox order')
    assert.equal(copies.length,1);assert.ok(copies[0].to.startsWith(`${target}/${me}/forward-`));assert.ok(!copies[0].to.includes(source));assert.equal(sent[0].attachments[0].path,copies[0].to)
    failSecond=false
    const retry=await forwardSelectedMessages(source,[first,second],target,requests,me)
    assert.deepEqual(retry.data.completed,[first,second]);assert.equal(copies.length,1,'confirmed private files are not copied twice');assert.equal(destination.size,2)
    const sentCount=sent.length;await forwardSelectedMessages(source,[first,second],target,requests,me);assert.equal(sent.length,sentCount)
    const foreignResult=await forwardSelectedMessages(source,[foreign],target,requests,me);assert.equal(foreignResult.data.completed.length,0);assert.equal(sent.length,sentCount)
    rows[0].attachments[0].path=`${outside}/${other}/private.jpg`
    const spoof=await forwardSelectedMessages(source,[first],target,{[first]:uuid(200)},me);assert.equal(spoof.data.completed.length,0);assert.equal(copies.length,1)
    const removed=await deleteSelectedMessages(source,[second,first,foreign],me);assert.deepEqual(deleted,[second]);assert.deepEqual(removed.data.failed.map(row=>row.id),[first,foreign])
  }finally{for(const [id,old]of replaced){if(old)require.cache[id]=old;else delete require.cache[id]}}
})

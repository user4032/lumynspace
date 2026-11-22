import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {PGlite} from '@electric-sql/pglite'

test('chat acknowledgement atomically clears only read message notifications, reconciles legacy rows and preserves other activity',async()=>{
  const db=new PGlite(),a='10000000-0000-4000-8000-000000000001',b='10000000-0000-4000-8000-000000000002',c='10000000-0000-4000-8000-000000000003',conv='20000000-0000-4000-8000-000000000001',first='30000000-0000-4000-8000-000000000001',second='30000000-0000-4000-8000-000000000002'
  const login=async(id,extra={})=>{await db.exec('reset role');await db.query("select set_config('request.jwt.claims',$1,false)",[JSON.stringify({sub:id,...extra})]);await db.exec(`set role ${id?'authenticated':'anon'}`)}
  try{
    await db.exec(`create role anon;create role authenticated;create schema auth;grant usage on schema auth,public to anon,authenticated;
      create function auth.uid() returns uuid language sql stable as $$select (nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub')::uuid$$;
      create function public.lumyn_mfa_allowed() returns boolean language sql stable as $$select coalesce((nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'mfa')::boolean,true)$$;
      create function public.lumyn_account_active() returns boolean language sql stable as $$select coalesce((nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'active')::boolean,true)$$;
      create function public.lumyn_session_active() returns boolean language sql stable as $$select coalesce((nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'session')::boolean,true)$$;
      create table public.conversations(id uuid primary key,updated_at timestamptz default now());
      create table public.conversation_members(conversation_id uuid references public.conversations,user_id uuid,last_read_at timestamptz default '2000-01-01');
      create table public.messages(id uuid primary key,conversation_id uuid references public.conversations,sender_id uuid,created_at timestamptz default now());
      create table public.notifications(id uuid primary key default gen_random_uuid(),recipient_id uuid,actor_id uuid,type text,conversation_id uuid,created_at timestamptz default now(),read_at timestamptz);
      create function public.is_conversation_member(conv uuid) returns boolean language sql stable security definer as $$select exists(select 1 from public.conversation_members where conversation_id=conv and user_id=auth.uid())$$;
      grant select on public.notifications,public.conversation_members to authenticated;
      insert into public.conversations(id) values('${conv}');insert into public.conversation_members(conversation_id,user_id) values('${conv}','${a}'),('${conv}','${b}');`)
    const sql=await readFile(new URL('../supabase/migrations/0042_chat_read_notifications.sql',import.meta.url),'utf8');assert.equal(await readFile(new URL('../supabase/apply-chat-read-notifications.sql',import.meta.url),'utf8'),sql);await db.exec(sql);await db.exec(sql)
    await db.exec(`create trigger messages_after_insert after insert on public.messages for each row execute function public.on_message_insert();insert into public.messages values('${first}','${conv}','${a}','2026-11-22T12:00:00.123456Z'),('${second}','${conv}','${a}','2026-11-22T12:00:00.123457Z');insert into public.notifications(recipient_id,actor_id,type,conversation_id,created_at) values('${b}','${a}','message','${conv}','2030-01-01'),('${b}','${a}','follow',null,now());`)
    await login(b)
    const ack=id=>db.query('select public.acknowledge_chat_read($1,$2)',[conv,id])
    const rows=async()=>(await db.query('select type,message_id,read_at from public.notifications where recipient_id=$1',[b])).rows
    await ack(first);let result=await rows();assert.ok(result.find(n=>n.message_id===first).read_at);assert.equal(result.find(n=>n.message_id===second).read_at,null);assert.equal(result.find(n=>!n.message_id&&n.type==='message').read_at,null)
    await ack(second);result=await rows();assert.ok(result.filter(n=>n.type==='message').every(n=>n.read_at));assert.equal(result.find(n=>n.type==='follow').read_at,null)
    await ack(first);assert.match((await db.query('select last_read_at::text stamp from public.conversation_members where user_id=$1',[b])).rows[0].stamp,/\.123457/)
    await db.exec('reset role');await db.exec("update public.notifications set read_at=null where message_id is null and type='message'");await login(b);await ack(null);assert.ok((await rows()).filter(n=>n.type==='message').every(n=>n.read_at))
    await login(a);await assert.rejects(ack(first),/message_unavailable/)
    await login(c);await assert.rejects(ack(first),/forbidden/)
    for(const guard of ['mfa','session','active']){await login(b,{[guard]:false});await assert.rejects(ack(first),/forbidden/)}
    await login(null);await assert.rejects(ack(null),/permission denied/)
  }finally{await db.close()}
})

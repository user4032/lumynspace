import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {PGlite} from '@electric-sql/pglite'

test('chat preferences are private and merge safely; reminders retain read receipts; media search enforces membership and stable pagination',async()=>{
  const db=new PGlite(),a='10000000-0000-4000-8000-000000000001',b='10000000-0000-4000-8000-000000000002',c='10000000-0000-4000-8000-000000000003',conv='20000000-0000-4000-8000-000000000001'
  const login=async(id,extra={})=>{await db.exec('reset role');await db.query("select set_config('request.jwt.claims',$1,false)",[JSON.stringify({sub:id,...extra})]);await db.exec(`set role ${id?'authenticated':'anon'}`)}
  try{
    await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create schema auth;grant usage on schema auth,public to anon,authenticated;
      create function auth.uid() returns uuid language sql stable as $$select (nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub')::uuid$$;
      create function public.lumyn_mfa_allowed() returns boolean language sql stable as $$select coalesce((nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'mfa')::boolean,true)$$;
      create function public.lumyn_account_active() returns boolean language sql stable as $$select coalesce((nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'active')::boolean,true)$$;
      create function public.lumyn_session_active() returns boolean language sql stable as $$select coalesce((nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'session')::boolean,true)$$;
      create table public.profiles(id uuid primary key);create table public.conversations(id uuid primary key,saved_for uuid);
      create table public.conversation_members(conversation_id uuid references public.conversations on delete cascade,user_id uuid,last_read_at timestamptz default '2026-11-01',primary key(conversation_id,user_id));
      create table public.messages(id uuid primary key default gen_random_uuid(),conversation_id uuid references public.conversations on delete cascade,sender_id uuid,content text default '',attachments jsonb default '[]',created_at timestamptz default now());
      create function public.is_conversation_member(conv uuid) returns boolean language sql stable security definer as $$select exists(select 1 from public.conversation_members where conversation_id=conv and user_id=auth.uid())$$;
      alter table public.messages enable row level security;create policy message_read on public.messages for select to authenticated using(public.is_conversation_member(conversation_id));
      grant select on public.messages,public.conversation_members to authenticated;
      insert into public.profiles values('${a}'),('${b}'),('${c}');insert into public.conversations values('${conv}',null);
      insert into public.conversation_members(conversation_id,user_id) values('${conv}','${a}'),('${conv}','${b}');
      insert into public.messages(conversation_id,sender_id,attachments) select '${conv}','${a}','[{"kind":"image","name":"Photo_100%.jpg","mime":"image/jpeg","path":"photo"}]' from generate_series(1,45);
      insert into public.messages(conversation_id,sender_id,content,attachments) values('${conv}','${a}','https://example.com/clip','[{"kind":"file","name":"clip.mp4","mime":"video/mp4"}]'),('${conv}','${a}','literal _ query','[{"kind":"file","name":"report_100%.pdf","mime":"application/pdf"}]');`)
    const sql=await readFile(new URL('../supabase/migrations/0041_chat_organization.sql',import.meta.url),'utf8')
    assert.equal(await readFile(new URL('../supabase/apply-chat-organization.sql',import.meta.url),'utf8'),sql)
    await db.exec(sql);await db.exec(sql);await login(a)
    const change=async(action,stamp=null)=>(await db.query('select public.set_conversation_preference($1,$2,$3) p',[conv,action,stamp])).rows[0].p
    const pinned=await change('pin');await change('archive');let pref=await change('unread');assert.equal(pref.pinnedAt,pinned.pinnedAt);assert.equal(pref.archived,true)
    const stamp=pref.markedUnreadAt;await db.exec('select pg_sleep(0.002)');pref=await change('unread');await change('clear-unread',stamp);assert.equal((await change('pin')).markedUnreadAt,pref.markedUnreadAt)
    assert.equal((await change('clear-unread',pref.markedUnreadAt)).markedUnreadAt,null)
    assert.equal((await db.query('select last_read_at from public.conversation_members where user_id=$1',[a])).rows[0].last_read_at.toISOString(),'2026-11-01T00:00:00.000Z')
    await assert.rejects(db.query('update public.conversation_preferences set archived=false'),/permission denied/)
    const media=async(kind,q='',cursor=null)=>(await db.query('select * from public.search_chat_library($1,$2,$3,$4,$5)',[conv,kind,q,cursor?.created_at??null,cursor?.id??null])).rows
    const first=await media('photos','100%');assert.equal(first.length,41);const next=await media('photos','100%',first[39]);assert.equal(next.length,5);assert.equal(new Set([...first.slice(0,40),...next].map(r=>r.id)).size,45)
    assert.equal((await media('videos')).length,1);assert.equal((await media('files','_100%')).length,1);assert.equal((await media('files','_100X')).length,0);assert.equal((await media('links')).length,1)
    await login(b);assert.equal((await db.query('select * from public.conversation_preferences')).rows.length,0);await change('unread');assert.equal((await db.query('select user_id from public.conversation_preferences')).rows[0].user_id,b)
    await login(c);await assert.rejects(change('archive'),/forbidden/);await assert.rejects(media('photos'),/forbidden/)
    for(const guard of ['mfa','session','active']){await login(a,{[guard]:false});assert.equal((await db.query('select * from public.conversation_preferences')).rows.length,0);await assert.rejects(change('pin'),/forbidden/);await assert.rejects(media('photos'),/forbidden/)}
    await login(null);await assert.rejects(change('pin'),/permission denied/)
  }finally{await db.close()}
})


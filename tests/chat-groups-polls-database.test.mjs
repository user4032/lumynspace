import test from "node:test"
import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { PGlite } from "@electric-sql/pglite"

test("group events, trusted forwarding and polls protect membership, anonymous votes and voting rules", async () => {
  const db = new PGlite()
  const a="10000000-0000-4000-8000-000000000001", b="10000000-0000-4000-8000-000000000002", c="10000000-0000-4000-8000-000000000003"
  const group="20000000-0000-4000-8000-000000000001", other="20000000-0000-4000-8000-000000000002"
  const id=n=>`30000000-0000-4000-8000-${String(n).padStart(12,"0")}`
  const rows=async(sql,args=[]) => (await db.query(sql,args)).rows
  const login=async(user,extra={})=>{await db.exec("reset role");await db.query("select set_config('request.jwt.claims',$1,false)",[JSON.stringify({sub:user,...extra})]);await db.exec(user?"set role authenticated":"set role anon")}
  const read=async(n)=>(await rows("select public.read_chat_poll($1) poll",[id(n)]))[0].poll
  const create=async(n,anonymous=true,change=true,multiple=false,deadline=null)=>rows("select public.create_chat_poll($1,$2,'Коли зустрінемось?','[\"Сьогодні\",\"Завтра\",\"У вихідні\"]',$3,$4,$5,$6)",[id(n),group,anonymous,change,multiple,deadline])
  const vote=async(n,choices)=>(await rows("select public.vote_chat_poll($1,$2) poll",[id(n),choices]))[0].poll
  try {
    await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create schema auth;grant usage on schema auth,public to anon,authenticated;
      create function auth.uid() returns uuid language sql stable as $$select (nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub')::uuid$$;
      create function public.lumyn_mfa_allowed() returns boolean language sql stable as $$select coalesce((nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'mfa')::boolean,true)$$;
      create function public.lumyn_account_active() returns boolean language sql stable as $$select coalesce((nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'active')::boolean,true)$$;
      create function public.lumyn_session_active() returns boolean language sql stable as $$select coalesce((nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'session')::boolean,true)$$;
      create table public.profiles(id uuid primary key,username text,display_name text);
      create table public.conversations(id uuid primary key,created_by uuid references profiles,is_group boolean,title text,updated_at timestamptz default now());
      create table public.conversation_members(conversation_id uuid references conversations on delete cascade,user_id uuid references profiles,primary key(conversation_id,user_id));
      create table public.messages(id uuid primary key default gen_random_uuid(),conversation_id uuid references conversations on delete cascade,sender_id uuid references profiles,content text,created_at timestamptz default now(),attachments jsonb default '[]');
      create function public.is_conversation_member(conv uuid) returns boolean language sql stable security definer set search_path='' as $$select exists(select 1 from public.conversation_members where conversation_id=conv and user_id=auth.uid())$$;
      alter table public.messages enable row level security;
      create policy message_read on messages for select to authenticated using(public.is_conversation_member(conversation_id));
      create policy message_insert on messages for insert to authenticated with check(sender_id=auth.uid() and public.is_conversation_member(conversation_id));
      create policy message_update on messages for update to authenticated using(sender_id=auth.uid());
      grant select on profiles,conversations,conversation_members to authenticated;grant select,insert,update on messages to authenticated;grant insert,delete on conversation_members to authenticated;grant update on conversations to authenticated;
      insert into profiles values('${a}','alice','Аліса'),('${b}','bob','Богдан'),('${c}','carol','Кароліна');
      insert into conversations values('${group}','${a}',true,'Група',now()),('${other}','${c}',true,'Інша',now());
      insert into conversation_members values('${group}','${a}'),('${group}','${b}'),('${other}','${c}');`)
    const migration=await readFile(new URL("../supabase/migrations/0045_chat_groups_polls.sql",import.meta.url),"utf8")
    await db.exec(migration);await db.exec(migration)
    await login(a)
    await rows("select public.update_chat_group($1,'Нова група','Опис',null)",[group])
    await create(1,true,false)
    await create(1,true,false)
    assert.equal((await rows("select * from messages where id=$1",[id(1)])).length,1)
    await vote(1,[0]);await vote(1,[0])
    await assert.rejects(vote(1,[1]),/vote_locked/)
    await assert.rejects(vote(1,[]),/vote_locked/)
    await login(b)
    await vote(1,[1]); const anonymous=await read(1)
    assert.equal(anonymous.total,2);assert.deepEqual(anonymous.options.map(o=>o.voters),[[],[],[]]);assert.deepEqual(anonymous.mine,[1])
    await assert.rejects(rows("select * from lumyn_private.chat_poll_votes"),/permission denied/)
    await assert.rejects(rows("select public.close_chat_poll($1)",[id(1)]),/forbidden/)
    await assert.rejects(rows("update conversations set title='Hack' where id=$1",[group]),/forbidden/)
    await login(c)
    assert.equal((await rows("select * from chat_polls")).length,0)
    await assert.rejects(read(1),/forbidden/);await assert.rejects(vote(1,[2]),/forbidden/)
    await login(a,{session:false});await assert.rejects(read(1),/forbidden/)
    await login(a,{mfa:false});await assert.rejects(create(2),/forbidden/)
    await login(a)
    await create(2,false,true,true);await vote(2,[0,2]);await vote(2,[1]);await vote(2,[])
    await login(b);await vote(2,[0,2]);const named=await read(2)
    assert.equal(named.total,1);assert.equal(named.options[0].voters[0].username,"bob");assert.deepEqual(named.mine,[0,2])
    await assert.rejects(vote(2,[3]),/invalid_vote/)
    await login(a);await rows("select public.close_chat_poll($1)",[id(2)]);assert.equal((await read(2)).closed,true);await assert.rejects(vote(2,[1]),/poll_closed/)
    await create(3);await assert.rejects(vote(3,[0,1]),/single_choice/)
    await db.exec("reset role");await rows("update chat_polls set closes_at=now()-interval '1 second' where message_id=$1",[id(3)]);await login(b);await assert.rejects(vote(3,[0]),/poll_closed/)
    await login(a);await rows("insert into conversation_members values($1,$2)",[group,c])
    assert.equal((await rows("select system_event->>'kind' kind from messages where system_event is not null"))[0].kind,"joined")
    await rows("delete from conversation_members where conversation_id=$1 and user_id=$2",[group,c])
    assert.ok((await rows("select system_event->>'kind' kind from messages")).some(row=>row.kind==="removed"))
    await assert.rejects(rows("insert into messages(conversation_id,sender_id,content,system_event) values($1,$2,'fake','{}')",[group,a]),/forbidden_event/)
    await rows("insert into messages(id,conversation_id,sender_id,content) values($1,$2,$3,'Справжній текст')",[id(10),group,a])
    await login(b)
    await rows("insert into messages(id,conversation_id,sender_id,content,forwarded_from) values($1,$2,$3,'Справжній текст',$4)",[id(11),group,b,JSON.stringify({messageId:id(10)})])
    assert.equal((await rows("select forwarded_from->>'username' name from messages where id=$1",[id(11)]))[0].name,"alice")
    await assert.rejects(rows("insert into messages(conversation_id,sender_id,content,forwarded_from) values($1,$2,'Фальшивий текст',$3)",[group,b,JSON.stringify({messageId:id(10)})]),/changed_forward/)
    await rows("update messages set content='Редаговано' where id=$1",[id(11)])
    assert.equal((await rows("select forwarded_from from messages where id=$1",[id(11)]))[0].forwarded_from,null)
    await rows("delete from conversation_members where conversation_id=$1 and user_id=$2",[group,b])
    await login(a);assert.ok((await rows("select system_event->>'kind' kind from messages")).some(row=>row.kind==="left"))
    await login("");await assert.rejects(read(1),/permission denied/)
  } finally { await db.close() }
})

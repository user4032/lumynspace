import test from "node:test"
import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { PGlite } from "@electric-sql/pglite"

test("saved conversations remain private; pins enforce membership, ownership, limits and session guards", async () => {
  const db = new PGlite()
  const a = "10000000-0000-4000-8000-000000000001", b = "10000000-0000-4000-8000-000000000002", c = "10000000-0000-4000-8000-000000000003"
  const dm = "20000000-0000-4000-8000-000000000001", group = "20000000-0000-4000-8000-000000000002"
  const login = async (id, extra = {}) => { await db.exec("reset role"); await db.query("select set_config('request.jwt.claims',$1,false)", [JSON.stringify({ sub: id, ...extra })]); await db.exec(`set role ${id ? "authenticated" : "anon"}`) }
  try {
    await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
      create schema auth;grant usage on schema auth,public to anon,authenticated;
      create function auth.uid() returns uuid language sql stable as $$select (nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub')::uuid$$;
      create function public.lumyn_mfa_allowed() returns boolean language sql stable as $$select coalesce((nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'mfa')::boolean,true)$$;
      create function public.lumyn_account_active() returns boolean language sql stable as $$select coalesce((nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'active')::boolean,true)$$;
      create function public.lumyn_session_active() returns boolean language sql stable as $$select coalesce((nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'session')::boolean,true)$$;
      create table public.profiles(id uuid primary key);
      create table public.conversations(id uuid primary key default gen_random_uuid(),created_by uuid references public.profiles,is_group boolean default false,title text);
      create table public.conversation_members(conversation_id uuid references public.conversations on delete cascade,user_id uuid references public.profiles,primary key(conversation_id,user_id));
      create table public.messages(id uuid primary key default gen_random_uuid(),conversation_id uuid references public.conversations on delete cascade,sender_id uuid references public.profiles,content text);
      create function public.is_conversation_member(conv uuid) returns boolean language sql stable security definer as $$select exists(select 1 from public.conversation_members where conversation_id=conv and user_id=auth.uid())$$;
      alter table public.messages enable row level security;
      create policy message_read on public.messages for select to authenticated using(public.is_conversation_member(conversation_id));
      grant select on public.messages,public.conversations,public.conversation_members to authenticated;
      grant insert on public.conversation_members to authenticated;
      insert into public.profiles values('${a}'),('${b}'),('${c}');
      insert into public.conversations(id,created_by,is_group) values('${dm}','${a}',false),('${group}','${a}',true);
      insert into public.conversation_members values('${dm}','${a}'),('${dm}','${b}'),('${group}','${a}'),('${group}','${b}');
      insert into public.messages(conversation_id,sender_id,content) select '${dm}','${a}',n::text from generate_series(1,11) n;
      insert into public.messages(conversation_id,sender_id,content) values('${group}','${a}','group');`)
    const sql = await readFile(new URL("../supabase/migrations/0040_chat_tools.sql", import.meta.url), "utf8")
    await db.exec(sql)
    await db.exec(sql)
    await db.exec(await readFile(new URL("../supabase/apply-chat-tools.sql", import.meta.url), "utf8"))
    await login(a)
    const saved = (await db.query("select public.get_saved_conversation() id")).rows[0].id
    assert.equal((await db.query("select public.get_saved_conversation() id")).rows[0].id, saved)
    await assert.rejects(db.query("insert into public.conversation_members values($1,$2)", [saved, b]), /saved_conversation_is_private/)
    await login(b)
    const otherSaved = (await db.query("select public.get_saved_conversation() id")).rows[0].id
    assert.notEqual(saved, otherSaved)
    const ids = (await db.query("select id from public.messages where conversation_id=$1 order by content::int", [dm])).rows.map(row => row.id)
    for (const id of ids.slice(0,10)) await db.query("select public.set_message_pin($1,true)", [id])
    await db.query("select public.set_message_pin($1,true)", [ids[0]])
    assert.equal((await db.query("select count(*)::int n from public.message_pins")).rows[0].n, 10)
    await assert.rejects(db.query("select public.set_message_pin($1,true)", [ids[10]]), /pin_limit/)
    await assert.rejects(db.query("insert into public.message_pins values($1,$2,$3,now())", [dm, ids[10], b]), /permission denied/)
    const groupId = (await db.query("select id from public.messages where conversation_id=$1", [group])).rows[0].id
    await assert.rejects(db.query("select public.set_message_pin($1,true)", [groupId]), /forbidden/)
    await login(a)
    await db.query("select public.set_message_pin($1,true)", [groupId])
    await login(c)
    assert.equal((await db.query("select * from public.message_pins")).rows.length, 0)
    await assert.rejects(db.query("select public.set_message_pin($1,false)", [ids[0]]), /forbidden/)
    for (const extra of [{mfa:false},{active:false},{session:false}]) {
      await login(a, extra)
      await assert.rejects(db.query("select public.get_saved_conversation()"), /forbidden/)
      await assert.rejects(db.query("select public.set_message_pin($1,false)", [ids[0]]), /forbidden/)
      assert.equal((await db.query("select * from public.message_pins")).rows.length, 0)
    }
    await login(null)
    await assert.rejects(db.query("select public.get_saved_conversation()"), /permission denied/)
    await db.exec("reset role")
    await db.query("delete from public.messages where id=$1", [ids[0]])
    await db.query("delete from public.conversation_members where conversation_id=$1 and user_id=$2", [dm, b])
    await login(b)
    assert.equal((await db.query("select * from public.message_pins where conversation_id=$1", [dm])).rows.length, 0)
    await login(a)
    assert.equal((await db.query("select count(*)::int n from public.message_pins where conversation_id=$1", [dm])).rows[0].n, 9)
  } finally { await db.close() }
})

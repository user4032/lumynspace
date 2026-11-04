import test from "node:test"
import assert from "node:assert/strict"
import { PGlite } from "@electric-sql/pglite"
import { readFile } from "node:fs/promises"

test("calm preferences and projects isolate users, respect mutes and require collaborator consent", async () => {
  const db = new PGlite()
  const a = "00000000-0000-4000-8000-000000000001", b = "00000000-0000-4000-8000-000000000002", c = "00000000-0000-4000-8000-000000000003"
  const rows = async (sql, values=[]) => (await db.query(sql, values)).rows
  const login = async id => { await db.exec("reset role"); await db.query("select set_config('test.uid',$1,false)",[id]); await db.exec("set role authenticated") }
  try {
    await db.exec(`
      create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
      grant usage on schema public to authenticated,anon,service_role;
      create schema auth; grant usage on schema auth to authenticated,service_role;
      create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid',true),'')::uuid $$;
      create function public.lumyn_mfa_allowed() returns boolean language sql stable as $$ select coalesce(current_setting('test.aal',true),'aal2') <> 'aal1' $$;
      create function public.lumyn_account_active() returns boolean language sql stable as $$ select true $$;
      create table profiles(id uuid primary key,is_private boolean default false);
      create table follows(follower_id uuid,following_id uuid,status text);
      create table blocks(blocker_id uuid,blocked_id uuid);
      create function public.is_blocked_between(a uuid,b uuid) returns boolean language sql stable security definer set search_path='' as $$ select exists(select 1 from public.blocks where (blocker_id=a and blocked_id=b) or (blocker_id=b and blocked_id=a)) $$;
      create function public.is_accepted_follower(a uuid,b uuid) returns boolean language sql stable security definer set search_path='' as $$ select exists(select 1 from public.follows where follower_id=a and following_id=b and status='accepted') $$;
      create table posts(id uuid primary key default gen_random_uuid(), author_id uuid references profiles,mode text default 'permanent',content text,audience text,reply_to uuid,repost_of uuid);
      create table notifications(id uuid primary key default gen_random_uuid(),recipient_id uuid,actor_id uuid,type text,post_id uuid,conversation_id uuid,agg_count int default 1);
      create table conversation_members(user_id uuid,conversation_id uuid,muted boolean default false);
      grant select on profiles to authenticated;
      grant select,insert on posts to authenticated;
      grant insert,select,update on notifications to authenticated;
      insert into profiles(id) values('${a}'),('${b}'),('${c}');
    `)
    for (const file of ["0034_calm_preferences.sql","0035_builder_projects.sql"]) {
      const sql = await readFile(new URL(`../supabase/migrations/${file}`,import.meta.url),"utf8")
      const bundle = await readFile(new URL("../supabase/apply-calm-builders.sql",import.meta.url),"utf8")
      assert.ok(bundle.replaceAll("\r\n","\n").includes(sql.replaceAll("\r\n","\n")),`${file}: manual rollout bundle must match tested migrations`)
      await db.exec(sql); await db.exec(sql)
    }
    await login(a)
    await rows("insert into user_preferences(user_id,settings) values($1,$2)",[a,{ light:false, replies:false }])
    await rows("select patch_calm_preferences($1)",[{focus:true}])
    const [prefs]=await rows("select settings from user_preferences where user_id=$1",[a])
    assert.deepEqual(prefs.settings,{light:false,replies:false,focus:true},"saving a focus toggle preserves notification choices")
    await assert.rejects(db.query("insert into user_preferences(user_id) values($1)",[b]))
    const [{ id: project }] = await rows("insert into projects(title) values('My project') returning id")
    await rows("insert into project_collaborators(project_id,user_id) values($1,$2)",[project,b])
    await assert.rejects(db.query("update projects set owner_id=$1 where id=$2",[b,project]))
    await login(b)
    assert.equal((await rows("select * from user_preferences")).length,0)
    assert.equal((await rows("update projects set title='Unaccepted' where id=$1 returning id",[project])).length,0)
    await rows("update project_collaborators set accepted=true where project_id=$1 and user_id=$2",[project,b])
    assert.equal((await rows("update projects set title='Shared' where id=$1 returning id",[project])).length,1)
    const updateId = "00000000-0000-4000-8000-000000000010"
    await rows("select publish_project_update($1,'An update',$2)",[project,updateId])
    await rows("select publish_project_update($1,'An update',$2)",[project,updateId])
    assert.equal((await rows("select * from posts")).length,1)
    await assert.rejects(db.query("select publish_project_update($1,'An update',$2,'bad_kind')",[project,"00000000-0000-4000-8000-000000000011"]))
    assert.equal((await rows("select * from posts")).length,1,"invalid metadata rolls back the entire publication")
    await assert.rejects(db.query("update project_collaborators set user_id=$1 where project_id=$2",[c,project]))
    await rows("insert into notifications(recipient_id,actor_id,type) values($1,$2,'light')",[a,b])
    assert.equal((await rows("select * from notifications")).length,0)
    await rows("insert into notifications(recipient_id,actor_id,type) values($1,$2,'follow')",[a,b])
    assert.equal((await rows("select * from notifications")).length,1)
    await rows("insert into post_thread_mutes(user_id,post_id) values($1,$2)",[b,updateId])
    const replyId="00000000-0000-4000-8000-000000000012"
    await rows("insert into posts(id,author_id,reply_to) values($1,$2,$3)",[replyId,b,updateId])
    await rows("insert into notifications(recipient_id,actor_id,type,post_id) values($1,$2,'reply',$3)",[b,a,replyId])
    assert.equal((await rows("select * from notifications")).length,1,"muting a root also silences nested replies")
    await db.exec("reset role")
    const conversation="00000000-0000-4000-8000-000000000013"
    await rows("insert into conversation_members(user_id,conversation_id,muted) values($1,$2,true)",[b,conversation])
    await login(a)
    await rows("insert into notifications(recipient_id,actor_id,type,conversation_id) values($1,$2,'message',$3)",[b,a,conversation])
    assert.equal((await rows("select * from notifications")).length,1,"muted chats do not create notifications")
    await login(c)
    assert.equal((await rows("update projects set title='Stranger' where id=$1 returning id",[project])).length,0)
    await rows("insert into project_follows(project_id) values($1)",[project])
    await assert.rejects(db.query("insert into project_follows(project_id,user_id) values($1,$2)",[project,b]))
    await db.exec("reset role")
    await rows("update profiles set is_private=true where id=$1",[a])
    await login(c)
    assert.equal((await rows("select * from projects where id=$1",[project])).length,0)
    await login(b)
    assert.equal((await rows("select * from projects where id=$1",[project])).length,1)
    await db.query("select set_config('test.aal','aal1',false)")
    assert.equal((await rows("select * from projects")).length,0)
    await assert.rejects(db.query("insert into user_preferences(user_id) values($1)",[b]))
  } finally { await db.close() }
})

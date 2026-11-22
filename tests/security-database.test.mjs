import assert from "node:assert/strict"
import test from "node:test"
import { readFile } from "node:fs/promises"
import { PGlite } from "@electric-sql/pglite"

test("database permission matrix: MFA, media ownership, deletion leases and write quotas", async () => {
  const db = new PGlite()
  const a = "00000000-0000-4000-8000-000000000001", b = "00000000-0000-4000-8000-000000000002"
  const admin = "00000000-0000-4000-8000-000000000003", enrolled = "00000000-0000-4000-8000-000000000004"
  const row = async (sql, params=[]) => (await db.query(sql, params)).rows
  const denied = (sql, params=[]) => assert.rejects(db.query(sql, params))
  const login = async (id, aal="aal1", role="authenticated") => {
    await db.exec("reset role")
    await db.query("select set_config('request.jwt.claims',$1,false)", [JSON.stringify({ sub:id || undefined, aal, role })])
    await db.exec(`set role ${role}`)
  }
  try {
    await db.exec(`
      create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls; create role authenticator nologin;
      grant usage on schema public to anon,authenticated,service_role;
      create schema auth; grant usage on schema auth to anon,authenticated,service_role;
      create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb,'{}'::jsonb) $$;
      create function auth.uid() returns uuid language sql stable as $$ select (auth.jwt()->>'sub')::uuid $$;
      create table auth.users(id uuid primary key);
      create table auth.mfa_factors(id uuid primary key default gen_random_uuid(),user_id uuid,status text);
      create table public.profiles(id uuid primary key references auth.users on delete cascade,username text,is_admin boolean default false,is_private boolean default false);
      create table public.posts(id uuid primary key default gen_random_uuid(),author_id uuid references public.profiles on delete cascade,audience text,media jsonb default '[]',content text default '',expires_at timestamptz,community_id uuid,circle_id uuid);
      create table public.blocks(blocker_id uuid,blocked_id uuid);
      create table public.follows(follower_id uuid,following_id uuid,status text);
      create table public.close_friends(owner_id uuid,friend_id uuid);
      create table public.circles(id uuid,owner_id uuid);
      create table public.circle_members(circle_id uuid,user_id uuid);
      create function public.can_view_community(uuid) returns boolean language sql stable as $$ select true $$;
      create table public.conversation_members(conversation_id uuid,user_id uuid);
      create table public.messages(id uuid primary key default gen_random_uuid(),conversation_id uuid,sender_id uuid,content text);
      create schema storage; grant usage on schema storage to anon,authenticated,service_role;
      create table storage.buckets(id text primary key,public boolean);
      create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text);
      alter table public.profiles enable row level security; alter table public.posts enable row level security; alter table storage.objects enable row level security;
      create policy profiles_read on public.profiles for select using(true);
      create policy posts_read on public.posts for select using(audience='public' or author_id=auth.uid());
      create policy posts_write on public.posts for insert with check(author_id=auth.uid());
      create policy files_own on storage.objects for all to authenticated using(split_part(name,'/',1)=auth.uid()::text) with check(split_part(name,'/',1)=auth.uid()::text);
      create policy legacy_broad_read on storage.objects for select using(true);
      grant select on public.profiles,public.posts,storage.objects to anon,authenticated; grant insert on public.posts,storage.objects to authenticated;
      insert into auth.users values('${a}'),('${b}'),('${admin}'),('${enrolled}');
      insert into public.profiles values('${a}','alice',false),('${b}','bob',false),('${admin}','admin',true),('${enrolled}','mfa_user',true);
      insert into auth.mfa_factors(user_id,status) values('${enrolled}','verified');
      insert into storage.buckets values('post-media',true),('chat-files',false);
    `)
    const baseline = await readFile(new URL("../supabase/migrations/0002_mvp.sql", import.meta.url), "utf8")
    for (const name of ["is_blocked_between", "is_accepted_follower", "can_view_post"]) {
      const definition = baseline.match(new RegExp(`create or replace function public\\.${name}\\([\\s\\S]*?\\$\\$;`))?.[0]
      assert.ok(definition, `missing ${name}`)
      await db.exec(definition)
    }
    await db.exec(await readFile(new URL("../supabase/apply-hardening.sql", import.meta.url), "utf8"))
    assert.equal((await row("select count(*)::int as n from lumyn_private.schema_restore_points"))[0].n,1)
    for (const name of ["0030_verified_sessions.sql","0031_post_media_access.sql","0032_account_deletion_jobs.sql","0033_write_limits.sql"]) {
      const sql = await readFile(new URL(`../supabase/migrations/${name}`, import.meta.url), "utf8")
      await db.exec(sql)
      if (name !== "0030_verified_sessions.sql") await db.exec(sql)
    }
    const rpcFix = await readFile(new URL("../supabase/fix-read-only-rpc.sql", import.meta.url), "utf8")
    await db.exec(rpcFix)
    await db.exec(rpcFix)
    await login(enrolled)
    assert.equal((await row("select * from profiles")).length,0)
    assert.equal((await row("select public.is_admin() as ok"))[0].ok,false)
    await denied("select public.lumyn_request_guard()")
    await denied("insert into posts(author_id,audience) values($1,'public')",[enrolled])
    await login(enrolled,"aal2")
    assert.equal((await row("select public.is_admin() as ok"))[0].ok,true)
    await row("select public.lumyn_request_guard()")
    await login(a)
    assert.equal((await row("select * from profiles")).length,4)
    const path = `${a}/secret.jpg`
    const [post] = await row("insert into posts(author_id,audience,media) values($1,'close_friends',$2) returning id",[a,JSON.stringify([{type:"image",url:`https://project.supabase.co/storage/v1/object/public/post-media/${path}`}])])
    await row("insert into storage.objects(bucket_id,name) values('post-media',$1)",[path])
    assert.equal((await row("select public.can_access_post_media($1) as ok",[path]))[0].ok,true)
    await login(b)
    assert.equal((await row("select public.can_access_post_media($1) as ok",[path]))[0].ok,false)
    assert.equal((await row("select * from storage.objects")).length,0)
    await db.exec("reset role")
    await row("insert into close_friends values($1,$2)",[a,b])
    await login(b)
    assert.equal((await row("select public.can_access_post_media($1) as ok",[path]))[0].ok,true)
    await db.exec("reset role")
    await row("insert into blocks values($1,$2)",[a,b])
    await login(b)
    assert.equal((await row("select public.can_access_post_media($1) as ok",[path]))[0].ok,false)
    await db.exec("reset role; delete from blocks; delete from close_friends")
    await row("update posts set audience='circle',circle_id=$1 where id=$2",[admin,post.id])
    await row("insert into circles values($1,$2)",[admin,a])
    await row("insert into circle_members values($1,$2)",[admin,b])
    await login(b)
    assert.equal((await row("select public.can_access_post_media($1) as ok",[path]))[0].ok,true)
    await db.exec("reset role")
    await row("update profiles set is_private=true where id=$1",[a])
    await login(b)
    assert.equal((await row("select public.can_access_post_media($1) as ok",[path]))[0].ok,false)
    await db.exec("reset role")
    await row("insert into follows values($1,$2,'accepted')",[b,a])
    await login(b)
    assert.equal((await row("select public.can_access_post_media($1) as ok",[path]))[0].ok,true)
    await db.exec("reset role")
    await row("update posts set expires_at=now()-interval '1 minute' where id=$1",[post.id])
    await login(b)
    assert.equal((await row("select public.can_access_post_media($1) as ok",[path]))[0].ok,false)
    await db.exec("reset role; delete from circle_members; delete from follows")
    await row("update profiles set is_private=false where id=$1",[a])
    await row("update posts set expires_at=null,audience='close_friends' where id=$1",[post.id])
    await login(b)
    await row("insert into posts(author_id,audience,media) values($1,'public',$2)",[b,JSON.stringify([{type:"image",url:`/api/media/post-media/${path}`}])])
    assert.equal((await row("select public.can_access_post_media($1) as ok",[path]))[0].ok,false)
    await login("","aal1","anon")
    assert.equal((await row("select public.can_access_post_media($1) as ok",[path]))[0].ok,false)

    await db.exec("reset role")
    await row("insert into conversation_members values($1,$2)",[admin,b])
    await row("insert into messages(conversation_id,sender_id,content) values($1,$2,$3)",[admin,a,`https://project.supabase.co/storage/v1/object/public/post-media/${path}.other`])
    await login(b)
    assert.equal((await row("select public.can_access_post_media($1) as ok",[path]))[0].ok,false)
    await db.exec("reset role")
    await row("update messages set content=$1",[`https://project.supabase.co/storage/v1/object/public/post-media/${path}`])
    await login(b)
    assert.equal((await row("select public.can_access_post_media($1) as ok",[path]))[0].ok,true)
    await db.exec("reset role; delete from messages")
    await db.exec("reset role")
    await row("update posts set audience='public' where id=$1",[post.id])
    await login("","aal1","anon")
    assert.equal((await row("select public.can_access_post_media($1) as ok",[path]))[0].ok,true)
    await db.exec("reset role")
    await row("update posts set audience='close_friends' where id=$1",[post.id])
    await login("","aal1","anon")
    assert.equal((await row("select public.can_access_post_media($1) as ok",[path]))[0].ok,false)

    await login(a)
    await denied("select public.claim_account_deletion()")
    await denied("select * from lumyn_private.account_deletion_jobs")
    const [{ id: job }] = await row("select public.request_account_deletion('alice') as id")
    assert.equal((await row("select public.request_account_deletion('alice') as id"))[0].id,job)
    assert.equal((await row("select * from public.profiles")).length,0)
    await denied("select public.lumyn_request_guard()")
    await db.exec("select set_config('request.path','/rpc/account_deletion_status',false)")
    assert.equal((await row("select * from public.account_deletion_status()"))[0].status,"pending")
    await login("","aal1","service_role")
    const [claimed] = await row("select * from public.claim_account_deletion()")
    assert.equal(claimed.job_id,job)
    assert.equal((await row("select * from public.claim_account_deletion()")).length,0)
    await denied("select public.finish_account_deletion($1,$2,null)",[job,claimed.lease])
    assert.equal((await row("select * from public.account_deletion_files($1,$2)",[job,claimed.lease])).length,1)
    await row("select public.finish_account_deletion($1,$2,'file_removal_failed')",[job,claimed.lease])
    await db.exec("reset role")
    assert.equal((await row("select count(*)::int as n from auth.users where id=$1",[a]))[0].n,1)
    await row("update lumyn_private.account_deletion_jobs set retry_at=now()-interval '1 second' where id=$1",[job])
    await login("","aal1","service_role")
    const [retried] = await row("select * from public.claim_account_deletion()")
    assert.notEqual(retried.lease,claimed.lease)
    await denied("select public.finish_account_deletion($1,$2,null)",[job,claimed.lease])
    await db.exec("reset role")
    await row("delete from storage.objects where name=$1",[path])
    await row("delete from auth.users where id=$1",[a])
    await login("","aal1","service_role")
    await row("select public.finish_account_deletion($1,$2,null)",[job,retried.lease])
    await db.exec("reset role")
    assert.equal((await row("select status from lumyn_private.account_deletion_jobs where id=$1",[job]))[0].status,"done")

    await login(b)
    await db.exec("select set_config('request.path','/rpc/for_you_feed',false); select set_config('request.method','POST',false); begin read only")
    try { await row("select public.lumyn_request_guard()") }
    finally { await db.exec("rollback") }
    await login(enrolled)
    await db.exec("begin read only")
    try { await denied("select public.lumyn_request_guard()") }
    finally { await db.exec("rollback") }
    await login(b)
    await db.exec("reset role; delete from lumyn_private.write_limits; set role authenticated")
    await db.exec("select set_config('request.path','/posts',false); select set_config('request.method','POST',false)")
    await db.exec("begin")
    try {
      for (let i=0;i<30;i++) {
        await row("select public.lumyn_request_guard()")
        await row("insert into posts(author_id,audience) values($1,'public')",[b])
      }
      await db.exec("savepoint quota_boundary")
      await denied("insert into posts(author_id,audience) values($1,'public')",[b])
      await db.exec("rollback to savepoint quota_boundary")
      await denied("insert into posts(author_id,audience) select $1,'public' from generate_series(1,20)",[b])
      await db.exec("rollback to savepoint quota_boundary")
      await db.exec("select set_config('request.method','GET',false)")
      await row("select public.lumyn_request_guard()")
    } finally {
      await db.exec("rollback")
    }
  } finally { await db.close() }
})

import test from "node:test"
import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { PGlite } from "@electric-sql/pglite"

test("new-project API setup preserves row visibility, column-limited updates and private schema boundaries", async () => {
  const db = new PGlite()
  const sql = await readFile(new URL("../supabase/staging-api-grants.sql", import.meta.url), "utf8")
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
      create schema lumyn_private; create table lumyn_private.staging_migrations(name text);
      create table lumyn_private.support_tickets(body text);
      create table public.profiles(id int primary key,username text,is_admin boolean default false);
      create table public.posts(id int primary key,public boolean,content text);
      alter table public.profiles enable row level security; alter table public.posts enable row level security;
      create policy profile_read on public.profiles for select using(true);
      create policy profile_update on public.profiles for update to authenticated using(id=1) with check(id=1);
      create policy post_read on public.posts for select using(public or current_user='authenticated');
      create policy post_insert on public.posts for insert to authenticated with check(true);
      grant update(username) on public.profiles to authenticated;
      create view public.feed_posts with(security_invoker=true) as select id,content from public.posts;
      insert into public.profiles values(1,'alice',false);
      insert into public.posts values(1,true,'visible'),(2,false,'private');`)
    await db.exec(sql)
    await db.exec(sql)
    await db.exec("set role anon")
    assert.deepEqual((await db.query("select content from public.feed_posts order by id")).rows.map(row => row.content), ["visible"])
    await assert.rejects(db.exec("insert into public.posts values(3,true,'forged')"), /permission denied/)
    await db.exec("reset role; set role authenticated")
    await db.exec("update public.profiles set username='edited' where id=1")
    await assert.rejects(db.exec("update public.profiles set is_admin=true where id=1"), /permission denied/)
    await assert.rejects(db.exec("truncate public.posts"), /permission denied/)
    await assert.rejects(db.exec("select * from lumyn_private.support_tickets"), /permission denied/)
    await db.exec("insert into public.posts values(3,true,'allowed')")
    await db.exec("reset role")
    assert.equal((await db.query("select is_admin from public.profiles where id=1")).rows[0].is_admin, false)
    await db.exec("create table public.unguarded(id int)")
    await assert.rejects(db.exec(sql), /staging_rls_required/)
    await db.exec("rollback")
  } finally { await db.close() }
})

import test from 'node:test'
import assert from 'node:assert/strict'
import { PGlite } from '@electric-sql/pglite'
import { readFile } from 'node:fs/promises'

test('support tickets and private attachments are admin-only; clients cannot forge replies or change recipients', async () => {
  const db = new PGlite()
  const id = '00000000-0000-4000-8000-000000000001'
  const ticket = '00000000-0000-4000-8000-000000000002'
  try {
    await db.exec(`
      create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
      grant usage on schema public to anon,authenticated,service_role;
      create table profiles(id uuid primary key);
      insert into profiles values('${id}');
      create function public.is_admin() returns boolean language sql stable as $$ select coalesce(current_setting('test.admin',true),'') = 'yes' and coalesce(current_setting('test.aal',true),'aal2') = 'aal2' and coalesce(current_setting('test.active',true),'yes') = 'yes' $$;
      create schema storage; grant usage on schema storage to anon,authenticated,service_role;
      create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint);
      create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text);
      alter table storage.objects enable row level security;
      grant all on storage.objects to anon,authenticated,service_role;
      create policy deliberately_broad_existing_policy on storage.objects for all to anon,authenticated using(true) with check(true);
    `)
    const sql = await readFile(new URL('../supabase/migrations/0036_support_inbox.sql', import.meta.url),'utf8')
    const bundle = await readFile(new URL('../supabase/apply-support-inbox.sql', import.meta.url),'utf8')
    assert.equal(bundle.replaceAll('\r\n','\n'),sql.replaceAll('\r\n','\n'))
    await db.exec(sql); await db.exec(sql)
    await db.exec(`set role service_role;
      insert into support_tickets(id,fingerprint,email,subject,message,ready) values('${ticket}','${'a'.repeat(64)}','person@example.com','Тест','Повідомлення користувача',true);
      insert into storage.objects(bucket_id,name) values('support-media','private.png'),('other','visible.png');
      reset role; set role anon;
    `)
    await assert.rejects(db.query('select * from support_tickets'))
    assert.equal((await db.query('select * from storage.objects')).rows.length,1)
    await db.exec('reset role; set role authenticated')
    assert.equal((await db.query('select * from support_tickets')).rows.length,0)
    assert.equal((await db.query('select * from support_replies')).rows.length,0)
    await assert.rejects(db.query(`insert into support_tickets(id) values(gen_random_uuid())`))
    await assert.rejects(db.query(`insert into support_replies(id) values(gen_random_uuid())`))
    await db.query("select set_config('test.admin','yes',false)")
    assert.equal((await db.query('select * from support_tickets')).rows.length,1)
    await assert.rejects(db.query("update support_tickets set email='attacker@example.com'"))
    await assert.rejects(db.query("update support_tickets set message='Forged content'"))
    await db.query("update support_tickets set status='closed'")
    assert.equal((await db.query('select status from support_tickets')).rows[0].status,'closed')
    await assert.rejects(db.query("insert into storage.objects(bucket_id,name) values('support-media','injected.html')"))
    for (const [key,value] of [['test.aal','aal1'],['test.active','no']]) {
      await db.query('select set_config($1,$2,false)',[key,value])
      assert.equal((await db.query('select * from support_tickets')).rows.length,0)
      await db.query('select set_config($1,$2,false)',[key,key==='test.aal'?'aal2':'yes'])
    }
    await db.exec('reset role; set role service_role')
    await db.query(`insert into support_replies(id,ticket_id,admin_id,message,mail_payload) values(gen_random_uuid(),$1,$2,'Відповідь',$3)`,[ticket,id,{to:'person@example.com'}])
    await assert.rejects(db.query(`insert into support_replies(id,ticket_id,message,mail_payload) values(gen_random_uuid(),$1,'Дубль',$2)`,[ticket,{}]))
    await db.exec('reset role')
    assert.equal((await db.query("select public from storage.buckets where id='support-media'")).rows[0].public,false)
  } finally { await db.close() }
})

import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {PGlite} from '@electric-sql/pglite'

test('device sessions list only owned sessions and revoked JWTs lose REST, table and Storage access while current/other users remain active',async()=>{
  const db=new PGlite()
  const a='00000000-0000-4000-8000-000000000001',b='00000000-0000-4000-8000-000000000002'
  const s1='00000000-0000-4000-8000-000000000011',s2='00000000-0000-4000-8000-000000000012',s3='00000000-0000-4000-8000-000000000013'
  const login=async(user,session)=>{await db.exec('reset role');await db.query("select set_config('test.claims',$1,false)",[JSON.stringify({sub:user,session_id:session,role:'authenticated'})]);await db.exec('set role authenticated')}
  try{
    await db.exec(`create role anon nologin;create role authenticated nologin;create role service_role nologin bypassrls;
      create schema auth;create schema lumyn_private;create schema storage;
      grant usage on schema public,auth,storage to anon,authenticated,service_role;
      create function auth.jwt() returns jsonb language sql stable as $$select coalesce(nullif(current_setting('test.claims',true),''),'{}')::jsonb$$;
      create function auth.uid() returns uuid language sql stable as $$select (auth.jwt()->>'sub')::uuid$$;
      create table auth.users(id uuid primary key);create table auth.sessions(id uuid primary key,user_id uuid,created_at timestamptz default now(),updated_at timestamptz default now(),user_agent text,not_after timestamptz);
      create table auth.refresh_tokens(id int primary key,session_id uuid references auth.sessions(id) on delete cascade);
      insert into auth.users values('${a}'),('${b}');
      insert into auth.sessions(id,user_id,user_agent) values('${s1}','${a}','Chrome'),('${s2}','${a}','Safari'),('${s3}','${b}','Firefox');
      insert into auth.refresh_tokens values(1,'${s1}'),(2,'${s2}'),(3,'${s3}');
      create function public.lumyn_mfa_allowed() returns boolean language sql stable as $$select coalesce(current_setting('test.mfa',true),'yes')='yes'$$;
      create function public.lumyn_account_active() returns boolean language sql stable as $$select true$$;
      create function lumyn_private.consume_write_limit(text,integer) returns void language sql as $$select$$;
      create table public.messages(id int);insert into public.messages values(1);alter table public.messages enable row level security;
      grant select on public.messages to authenticated;create policy broad on public.messages for select to authenticated using(true);
      create table storage.objects(id int);insert into storage.objects values(1);alter table storage.objects enable row level security;
      grant select on storage.objects to authenticated;create policy broad on storage.objects for select to authenticated using(true);`)
    const sql=await readFile(new URL('../supabase/migrations/0037_device_sessions.sql',import.meta.url),'utf8')
    const bundle=await readFile(new URL('../supabase/apply-device-sessions.sql',import.meta.url),'utf8')
    assert.equal(bundle.replaceAll('\r\n','\n'),sql.replaceAll('\r\n','\n'))
    await db.exec(sql);await db.exec(sql)
    const authSql=await readFile(new URL('../supabase/migrations/0038_end_auth_sessions.sql',import.meta.url),'utf8')
    assert.equal((await readFile(new URL('../supabase/apply-end-auth-sessions.sql',import.meta.url),'utf8')).replaceAll('\r\n','\n'),authSql.replaceAll('\r\n','\n'))
    await db.exec(authSql);await db.exec(authSql)
    await login(a,s1)
    assert.equal((await db.query('select * from my_device_sessions()')).rows.length,2)
    await db.query("select touch_my_session('Mobile Safari iPhone')")
    assert.equal((await db.query('select user_agent from my_device_sessions() where is_current')).rows[0].user_agent,'Mobile Safari iPhone')
    assert.equal((await db.query('select revoke_my_session($1) as ok',[s3])).rows[0].ok,false)
    await assert.rejects(db.query('select revoke_my_session($1)',[s1]))
    assert.equal((await db.query('select revoke_my_session($1) as ok',[s2])).rows[0].ok,true)
    await db.exec('reset role')
    assert.equal((await db.query('select * from auth.refresh_tokens where session_id=$1',[s2])).rows.length,0,'refresh tokens of the ended device are destroyed')
    assert.equal((await db.query('select * from auth.refresh_tokens')).rows.length,2,'current and another user tokens remain intact')
    await login(a,s1)
    assert.equal((await db.query('select * from my_device_sessions()')).rows.length,1)
    assert.equal((await db.query('select * from messages')).rows.length,1)
    await assert.rejects(db.query('select * from lumyn_private.revoked_sessions'))
    await login(a,s2)
    assert.equal((await db.query('select my_session_status() as ok')).rows[0].ok,false)
    assert.equal((await db.query('select * from messages')).rows.length,0)
    assert.equal((await db.query('select * from storage.objects')).rows.length,0)
    await assert.rejects(db.query('select lumyn_request_guard()'),/session_revoked/)
    await assert.rejects(db.query('select my_device_sessions()'))
    await assert.rejects(db.query('select touch_my_session()'))
    await login(b,s3)
    assert.equal((await db.query('select my_session_status() as ok')).rows[0].ok,true)
    assert.equal((await db.query('select * from messages')).rows.length,1)
    await login(a,s1)
    await db.query("select set_config('test.mfa','no',false)")
    await assert.rejects(db.query('select revoke_other_sessions()'))
    await db.query("select set_config('test.mfa','yes',false)")
    await db.query('select revoke_other_sessions()')
    assert.equal((await db.query('select my_session_status() as ok')).rows[0].ok,true)
    await db.exec('reset role;set role anon')
    await assert.rejects(db.query('select my_device_sessions()'))
  }finally{await db.close()}
})

import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {PGlite} from '@electric-sql/pglite'

test('QR device linking requires verified approval, private polling proof and one issuance lease; revoked, expired and rejected approvals cannot sign in',async()=>{
  const db=new PGlite(),a='00000000-0000-4000-8000-000000000001',b='00000000-0000-4000-8000-000000000002',session='00000000-0000-4000-8000-000000000011',id='00000000-0000-4000-8000-000000000021',lease='00000000-0000-4000-8000-000000000031'
  const login=async(role,sub=a)=>{await db.exec('reset role');await db.query("select set_config('test.claims',$1,false)",[JSON.stringify({role,sub,session_id:session})]);await db.exec(`set role ${role}`)}
  const service=async(action,key=id,proof='a'.repeat(64),token='',requestLease=lease)=>{
    return (await db.query('select device_link_service($1,$2,$3,$4,$5,$6,$7,$8) as value',[action,key,proof,'Комп’ютер · Windows · Chrome','b'.repeat(64),'1738',requestLease,token])).rows[0].value
  }
  const review=async(action,key=id)=>(await db.query('select my_device_link($1,$2) as value',[action,key])).rows[0].value
  try{
    await db.exec(`create role anon nologin;create role authenticated nologin;create role service_role nologin bypassrls;
      create schema auth;create schema lumyn_private;grant usage on schema auth,public to anon,authenticated,service_role;
      create function auth.jwt() returns jsonb language sql stable as $$select coalesce(nullif(current_setting('test.claims',true),''),'{}')::jsonb$$;
      create function auth.uid() returns uuid language sql stable as $$select (auth.jwt()->>'sub')::uuid$$;
      create table auth.users(id uuid primary key);insert into auth.users values('${a}'),('${b}');
      create table auth.sessions(id uuid primary key,user_id uuid,not_after timestamptz);insert into auth.sessions values('${session}','${a}',null);
      create table lumyn_private.revoked_sessions(session_id uuid);create table lumyn_private.account_deletion_jobs(user_id uuid);
      create function public.lumyn_session_active() returns boolean language sql stable as $$select coalesce(current_setting('test.session',true),'yes')='yes'$$;
      create function public.lumyn_mfa_allowed() returns boolean language sql stable as $$select coalesce(current_setting('test.mfa',true),'yes')='yes'$$;
      create function public.lumyn_account_active() returns boolean language sql stable as $$select true$$;
      create function lumyn_private.consume_write_limit(text,integer) returns void language sql as $$select$$;`)
    const sql=await readFile(new URL('../supabase/apply-device-link.sql',import.meta.url),'utf8')
    assert.equal(sql.replaceAll('\r\n','\n'),(await readFile(new URL('../supabase/migrations/0039_device_link.sql',import.meta.url),'utf8')).replaceAll('\r\n','\n'))
    await db.exec(sql);await db.exec(sql)
    await login('service_role');await assert.rejects(db.query('select * from lumyn_private.device_links'))
    assert.equal((await service('start')).status,'pending')
    assert.equal((await service('poll',id,'c'.repeat(64))).status,'expired','public ID does not allow polling')
    assert.equal((await service('poll')).status,'pending')
    await login('anon');await assert.rejects(review('approve'));await assert.rejects(service('poll'))
    await login('authenticated');await assert.rejects(service('poll'));await assert.rejects(db.query('select * from lumyn_private.device_links'))
    await db.query("select set_config('test.mfa','no',false)");await assert.rejects(review('approve'))
    await db.query("select set_config('test.mfa','yes',false)")
    const inspected=await review('inspect');assert.equal(inspected.code,'1738');assert.equal(inspected.token_hash,undefined);assert.equal(inspected.secret_hash,undefined)
    assert.equal((await review('approve')).status,'approved')
    await login('authenticated',b);assert.equal((await review('approve')).status,'approved')
    await login('service_role');const claimed=await service('poll');assert.equal(claimed.user_id,a,'first approver remains the target; clients cannot swap the recipient')
    assert.equal((await service('poll')).status,'pending','simultaneous polls do not mint multiple tokens')
    assert.equal((await service('issue',id,'a'.repeat(64),'d'.repeat(64),'00000000-0000-4000-8000-000000000099')).status,'pending')
    assert.equal((await service('issue',id,'a'.repeat(64),'d'.repeat(64))).status,'issued')
    assert.equal((await service('poll',id,'c'.repeat(64))).token_hash,undefined)
    assert.equal((await service('poll')).token_hash,'d'.repeat(64),'lost responses retry the same issued token')
    await service('complete');assert.equal((await service('poll')).status,'completed')
    const second='00000000-0000-4000-8000-000000000022';await service('start',second)
    await login('authenticated');await review('approve',second)
    await db.exec('reset role');await db.query('insert into lumyn_private.revoked_sessions values($1)',[session]);await login('service_role')
    assert.equal((await service('poll',second)).status,'rejected','revoking approving phone session invalidates pending handoff')
    const third='00000000-0000-4000-8000-000000000023';await service('start',third)
    await db.exec('reset role');await db.query("update lumyn_private.device_links set expires_at=now()-interval '1 second' where id=$1",[third]);await login('authenticated')
    assert.equal((await review('approve',third)).status,'expired');await login('service_role');assert.equal((await service('poll',third)).status,'expired')
    const fourth='00000000-0000-4000-8000-000000000024';await service('start',fourth);await login('authenticated');await review('reject',fourth);await login('service_role');assert.equal((await service('poll',fourth)).status,'rejected')
    for(let i=25;i<29;i++)await service('start',`00000000-0000-4000-8000-0000000000${i}`)
    await assert.rejects(service('start','00000000-0000-4000-8000-000000000029'),/rate_limited/)
  }finally{await db.close()}
})

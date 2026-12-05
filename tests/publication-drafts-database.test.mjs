import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {PGlite} from '@electric-sql/pglite'

test('publication drafts isolate owners, reject stale edits and publish due jobs once with current permissions',async()=>{
  const db=new PGlite(),a='10000000-0000-4000-8000-000000000001',b='10000000-0000-4000-8000-000000000002',circle='20000000-0000-4000-8000-000000000001'
  const id=n=>`30000000-0000-4000-8000-${String(n).padStart(12,'0')}`
  const value=text=>({text,image:null,code:null,poll:null,mode:'permanent',audience:'public',circleId:null,imageMeta:null})
  const login=async(user,role='authenticated',aal='aal1')=>{await db.exec('reset role');await db.query("select set_config('request.jwt.claims',$1,false),set_config('request.jwt.claim.sub','',false)",[JSON.stringify({sub:user||undefined,role,aal,iss:'https://fixture.supabase.co/auth/v1'})]);await db.exec(`set role ${role}`)}
  const save=async(n,revision,v,date=null)=>(await db.query('select public.save_publication_draft($1,$2,$3,$4,$5) item',[id(n),revision,JSON.stringify(v),date,'Europe/Kyiv'])).rows[0].item
  const work=async()=>{await login(null,'service_role');return(await db.query('select public.publish_due_publications() result')).rows[0].result}
  const due=async n=>{await db.exec('reset role');await db.query("update public.publication_drafts set publish_at=now()-interval '1 second',retry_at=null where id=$1",[id(n)])}
  const future=()=>new Date(Date.now()+300000).toISOString()
  try{
    await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create schema storage;create schema lumyn_private;grant usage on schema public,auth to anon,authenticated,service_role;
      create function auth.jwt() returns jsonb language sql stable as $$select coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb,'{}')$$;
      create function auth.uid() returns uuid language sql stable as $$select coalesce(nullif(current_setting('request.jwt.claim.sub',true),''),auth.jwt()->>'sub')::uuid$$;
      create table auth.mfa_factors(user_id uuid,status text);
      create table public.profiles(id uuid primary key,onboarded_at timestamptz default now(),blocked boolean default false,is_private boolean default false,widgets jsonb default '{}');
      create table public.blocks(blocker uuid,blocked uuid);
      create table public.follows(follower uuid,following uuid);
      create function public.is_blocked_between(uuid,uuid) returns boolean language sql stable as $$select exists(select 1 from public.blocks where (blocker,blocked) in (($1,$2),($2,$1)))$$;
      create function public.is_accepted_follower(uuid,uuid) returns boolean language sql stable as $$select exists(select 1 from public.follows where (follower,following)=($1,$2))$$;
      create function public.lumyn_mfa_allowed() returns boolean language sql stable security definer as $$select auth.uid() is not null and (auth.jwt()->>'aal'='aal2' or not exists(select 1 from auth.mfa_factors where user_id=auth.uid() and status='verified'))$$;
      create function public.lumyn_account_active() returns boolean language sql stable security definer as $$select exists(select 1 from public.profiles where id=auth.uid() and not blocked)$$;
      create function public.lumyn_session_active() returns boolean language sql stable as $$select true$$;
      create function lumyn_private.consume_write_limit(text,integer) returns void language plpgsql as $$begin if current_setting('test.rate_limited',true)='yes' then raise exception 'rate_limit_exceeded';end if;end$$;
      create type public.post_mode as enum('permanent','glow');create type public.post_audience as enum('public','close_friends','circle');
      create table public.circles(id uuid primary key,owner_id uuid);
      create table public.posts(id uuid primary key,author_id uuid references public.profiles,content text,media jsonb,mode public.post_mode,audience public.post_audience,circle_id uuid,community_id uuid,reply_to uuid,repost_of uuid,created_at timestamptz default now(),expires_at timestamptz);
      create table storage.objects(bucket_id text,name text,metadata jsonb);
      create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
      insert into storage.buckets values('post-media','post-media',true,52428800,array['image/jpeg','video/mp4']);
      create table public.messages(conversation_id uuid, content text, sender_id uuid);
      create table public.conversation_members(conversation_id uuid,user_id uuid);
      create function public.can_view_post(uuid) returns boolean language sql stable as $$select exists(select 1 from public.posts p where p.id=$1 and (p.author_id=auth.uid() or p.audience='public'))$$;
      grant usage on schema storage to anon,authenticated;
      grant select on storage.objects to anon,authenticated;
      alter table storage.objects enable row level security;
      create function public.normalize_post() returns trigger language plpgsql as $$begin new.created_at:=now();if new.mode='glow' then new.expires_at:=now()+interval '1 day';end if;return new;end$$;
      create trigger post_normalize before insert on public.posts for each row execute function public.normalize_post();
      insert into public.profiles(id) values('${a}'),('${b}');insert into public.circles values('${circle}','${a}');`)
    const sql=await readFile(new URL('../supabase/migrations/0043_publication_drafts.sql',import.meta.url),'utf8')+'\n'+await readFile(new URL('../supabase/migrations/0044_publication_conflict_response.sql',import.meta.url),'utf8');assert.equal(await readFile(new URL('../supabase/apply-publication-drafts.sql',import.meta.url),'utf8'),sql);await db.exec(sql);await db.exec(sql)
    await login(a);await assert.rejects(save(1,0,value('later'),future()),/worker_unavailable/)
    assert.deepEqual(await work(),{published:0,failed:0});await login(a)
    let draft=await save(1,0,value('later'),future());assert.equal(draft.status,'scheduled');const at=draft.publish_at;assert.equal((await save(1,0,value('later'),at)).revision,1)
    await assert.rejects(save(1,0,value('changed'),at),error=>error.message.includes('draft_conflict')&&error.code==='22023')
    await login(b);assert.equal((await db.query('select * from public.publication_drafts')).rows.length,0);await assert.rejects(save(1,1,value('stolen')),/forbidden/)
    await assert.rejects(db.query('select public.publish_due_publications()'),/permission denied/);await assert.rejects(db.query('update public.publication_drafts set status=$1',['published']),/permission denied/)
    await login(a);await db.query("select public.change_publication_draft($1,1,'cancel')",[id(1)]);await due(1);assert.equal((await work()).published,0)
    await login(a);draft=await save(1,2,value('later'),future());await due(1);assert.equal((await work()).published,1);assert.deepEqual(await work(),{published:0,failed:0});await db.exec('reset role');assert.equal((await db.query('select count(*)::int n from public.posts where id=$1',[id(1)])).rows[0].n,1)
    await login(a);const publish=()=>db.query('select public.publish_publication_draft($1,0,$2) id',[id(2),JSON.stringify(value('now'))]);assert.equal((await publish()).rows[0].id,id(2));assert.equal((await publish()).rows[0].id,id(2))
    const glow={...value('Glow later'),mode:'glow'};await save(3,0,glow,future());await due(3);assert.equal((await work()).published,1);await db.exec('reset role');assert.ok((await db.query('select expires_at>created_at alive from public.posts where id=$1',[id(3)])).rows[0].alive)
    await login(a);const image={...value('photo'),image:`https://fixture.supabase.co/storage/v1/object/public/post-media/${a}/image.jpg`,imageMeta:{width:10,height:10}}
    await assert.rejects(save(4,0,{...image,image:image.image.replace('fixture','other')}),/media_unavailable/)
    await db.exec('reset role');await db.query('insert into storage.objects(bucket_id,name,metadata) values($1,$2,$3)',['post-media',a+'/image.jpg',JSON.stringify({mimetype:'image/jpeg'})])
    await login(a);await save(4,0,image,future());await db.exec('reset role');await db.exec('delete from storage.objects');await due(4);assert.equal((await work()).failed,1)
    await login(a);await save(5,0,{...value('circle'),audience:'circle',circleId:circle},future());await db.exec('reset role');await db.exec('delete from public.circles');await due(5);assert.equal((await work()).failed,1)
    await login(a);await save(6,0,value('blocked'),future());await db.exec('reset role');await db.query('update public.profiles set blocked=true where id=$1',[a]);await due(6);assert.equal((await work()).failed,1);await db.exec('reset role');await db.query('update public.profiles set blocked=false where id=$1',[a])
    await login(a);await save(7,0,value('MFA changed'),future());await db.exec('reset role');await db.query("insert into auth.mfa_factors values($1,'verified')",[a]);await due(7);assert.equal((await work()).failed,1);assert.equal((await db.query("select auth.jwt()->>'role' role")).rows[0].role,'service_role');assert.equal((await db.query('select auth.uid() id')).rows[0].id,null)
    await login(a,'authenticated','aal2');await assert.rejects(save(8,0,value('too far'),new Date(Date.now()+100*86400000).toISOString()),/invalid_schedule/)
    await assert.rejects(db.query('select lumyn_private.publish_publication($1)',[id(1)]),/permission denied/)
    await login(null,'anon');await assert.rejects(save(9,0,value('guest')),/permission denied/)

    await db.exec('reset role')
    const audioMigration = await readFile(new URL('../supabase/migrations/0048_audio_media.sql', import.meta.url), 'utf8')
    await db.exec(audioMigration)
    await db.exec(audioMigration)
    const song = a + '/song.mp3', cover = a + '/cover.jpg', unlisted = a + '/unlisted.mp3'
    await db.query('update public.profiles set widgets=$2 where id=$1', [a, JSON.stringify({ profile_track: { path: song, cover } })])
    for (const [bucket, path, mime] of [['profile-audio',song,'audio/mpeg'],['profile-audio',cover,'image/jpeg'],['profile-audio',unlisted,'audio/mpeg'],['post-media', song, 'audio/mpeg']]) {
      await db.query('insert into storage.objects values($1,$2,$3)', [bucket, path, JSON.stringify({ mimetype: mime })])
    }
    const visibleTrackFiles = async () => (await db.query("select name from storage.objects where bucket_id='profile-audio' order by name")).rows.map(row=>row.name)
    await login(null,'anon');assert.deepEqual(await visibleTrackFiles(),[cover,song])
    await db.exec('reset role');await db.query('update public.profiles set is_private=true where id=$1',[a])
    await login(b);assert.deepEqual(await visibleTrackFiles(),[])
    await db.exec('reset role');await db.query('insert into public.follows values($1,$2)',[b,a])
    await login(b);assert.deepEqual(await visibleTrackFiles(),[cover,song])
    await db.exec('reset role');await db.query('insert into public.blocks values($1,$2)',[a,b])
    await login(b);assert.deepEqual(await visibleTrackFiles(),[])
    await login(a,'authenticated','aal2');assert.deepEqual(await visibleTrackFiles(),[cover,song,unlisted])
    const audio = {...value(''), image: '/api/media/post-media/'+song, imageMeta: { width:0,height:0,name:'Song',mime:'audio/mpeg' }}
    await save(10,0,audio,future());await due(10);assert.equal((await work()).published,1)
    await db.exec('reset role')
    assert.deepEqual((await db.query('select media from public.posts where id=$1',[id(10)])).rows[0].media,
      [{ type:'audio',url:audio.image,mime:'audio/mpeg',name:'Song' }])
    await login(b)
    assert.equal((await db.query('select public.can_access_post_media($1) allowed',[song])).rows[0].allowed,true)
  }finally{await db.close()}
})

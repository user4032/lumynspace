begin;
create table if not exists public.publication_drafts (
  id uuid primary key,
  author_id uuid not null references public.profiles(id) on delete cascade,
  value jsonb not null,
  status text not null default 'draft' check(status in ('draft','scheduled','published','failed')),
  publish_at timestamptz,
  timezone text not null default 'UTC',
  revision integer not null default 1,
  approved_aal text not null default 'aal1',
  post_id uuid references public.posts(id) on delete set null,
  error_code text,
  attempts integer not null default 0,
  retry_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists publication_drafts_owner on public.publication_drafts(author_id,updated_at desc);
create index if not exists publication_drafts_due on public.publication_drafts(publish_at) where status='scheduled';
alter table public.publication_drafts enable row level security;
revoke all on public.publication_drafts from public,anon,authenticated,service_role;
grant select on public.publication_drafts to authenticated,service_role;
drop policy if exists publication_drafts_owner on public.publication_drafts;
create policy publication_drafts_owner on public.publication_drafts for select to authenticated using(author_id=auth.uid() and public.lumyn_mfa_allowed() and public.lumyn_account_active() and public.lumyn_session_active());
create table if not exists lumyn_private.publication_worker (id boolean primary key default true check(id),last_seen_at timestamptz not null);
revoke all on lumyn_private.publication_worker from public,anon,authenticated,service_role;

create or replace function lumyn_private.valid_publication_value(v jsonb)
returns boolean language plpgsql immutable set search_path='' as $$
begin
  if v is null or jsonb_typeof(v)<>'object' or jsonb_typeof(v->'text') is distinct from 'string' or length(v->>'text')>2000
    or coalesce(v->>'mode','') not in ('permanent','glow') or coalesce(v->>'audience','') not in ('public','close_friends','circle') then return false; end if;
  if v->'image' is distinct from 'null'::jsonb and (jsonb_typeof(v->'image') is distinct from 'string' or length(v->>'image')>4000) then return false; end if;
  if v->'circleId' is distinct from 'null'::jsonb and (jsonb_typeof(v->'circleId') is distinct from 'string' or (v->>'circleId') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$') then return false; end if;
  if v->'code' is distinct from 'null'::jsonb and (jsonb_typeof(v->'code') is distinct from 'object' or jsonb_typeof(v#>'{code,lang}') is distinct from 'string' or length(v#>>'{code,lang}')>30 or jsonb_typeof(v#>'{code,code}') is distinct from 'string' or length(v#>>'{code,code}')>50000) then return false; end if;
  if v->'poll' is distinct from 'null'::jsonb then
    if jsonb_typeof(v->'poll') is distinct from 'array' then return false; end if;
    if jsonb_array_length(v->'poll')>4 or exists(select 1 from jsonb_array_elements(v->'poll') p where jsonb_typeof(p)<>'string' or length(p#>>'{}')>40) then return false; end if;
  end if;
  if v->'imageMeta' is distinct from 'null'::jsonb and (jsonb_typeof(v#>'{imageMeta,width}') is distinct from 'number' or jsonb_typeof(v#>'{imageMeta,height}') is distinct from 'number') then return false; end if;
  return length(v->>'text')>0 or v->'image'<>'null'::jsonb or v->'code'<>'null'::jsonb or v->'poll'<>'null'::jsonb;
end $$;
revoke all on function lumyn_private.valid_publication_value(jsonb) from public,anon,authenticated,service_role;

create or replace function lumyn_private.publication_media(p_url text,p_author uuid)
returns text language plpgsql security definer set search_path='' as $$
declare path text; mime text;
begin
  path:=case when p_url like '/api/media/post-media/%' then substring(p_url from 23) else (regexp_match(p_url,'^https://[^/[:space:]]+/storage/v1/object/public/post-media/([A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+)$'))[1] end;
  if path is null or split_part(path,'/',1)<>p_author::text or path like '%..%' then raise exception 'media_unavailable' using errcode='42501'; end if;
  select metadata->>'mimetype' into mime from storage.objects where bucket_id='post-media' and name=path;
  if mime is null or (mime not like 'image/%' and mime not like 'video/%') then raise exception 'media_unavailable' using errcode='42501'; end if;
  return mime;
end $$;
revoke all on function lumyn_private.publication_media(text,uuid) from public,anon,authenticated,service_role;

create or replace function lumyn_private.store_publication(p_id uuid,p_revision integer,p_value jsonb,p_publish_at timestamptz,p_timezone text)
returns public.publication_drafts language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); item public.publication_drafts; normalized jsonb:=p_value-'request';
begin
  if me is null or not public.lumyn_mfa_allowed() or not public.lumyn_account_active() or not public.lumyn_session_active() or not exists(select 1 from public.profiles where id=me and onboarded_at is not null) then raise exception 'forbidden' using errcode='42501'; end if;
  if p_id is null or p_revision is null or p_revision<0 or not coalesce(lumyn_private.valid_publication_value(normalized),false) or p_timezone is null or length(p_timezone)>100 or not exists(select 1 from pg_timezone_names where name=p_timezone) then raise exception 'invalid_draft' using errcode='22023'; end if;
  if normalized->'image'<>'null'::jsonb and normalized->>'image' not like '/api/media/post-media/'||me::text||'/%'
    and (coalesce(auth.jwt()->>'iss','') !~ '^https://[^/]+/auth/v1$' or normalized->>'image' not like regexp_replace(auth.jwt()->>'iss','/auth/v1$','')||'/storage/v1/object/public/post-media/'||me::text||'/%') then raise exception 'media_unavailable' using errcode='42501'; end if;
  if normalized->'image'<>'null'::jsonb then perform lumyn_private.publication_media(normalized->>'image',me); end if;
  perform pg_advisory_xact_lock(hashtextextended('publication-drafts:'||me::text,0));
  select * into item from public.publication_drafts where id=p_id for update;
  if found then
    if item.author_id<>me then raise exception 'forbidden' using errcode='42501'; end if;
    if item.status='published' then raise exception 'already_published' using errcode='22023'; end if;
    if item.value=normalized and item.publish_at is not distinct from p_publish_at and item.timezone=p_timezone and item.status=(case when p_publish_at is null then 'draft' else 'scheduled' end) then return item; end if;
    if item.revision<>p_revision then raise exception 'draft_conflict' using errcode='40001'; end if;
  elsif p_revision<>0 then raise exception 'draft_conflict' using errcode='40001';
  elsif (select count(*) from public.publication_drafts where author_id=me and status<>'published')>=100 then raise exception 'draft_limit' using errcode='22023'; end if;
  if p_publish_at is not null then
    if length(normalized->>'text')>(case when normalized->'image'<>'null'::jsonb or normalized->'code'<>'null'::jsonb or normalized->'poll'<>'null'::jsonb then 500 else 2000 end)
      or (normalized->'poll'<>'null'::jsonb and (select count(*) from jsonb_array_elements(normalized->'poll') p where length(trim(p#>>'{}'))>0)<2)
      or (trim(normalized->>'text')='' and normalized->'image'='null'::jsonb and length(trim(coalesce(normalized#>>'{code,code}','')))=0 and normalized->'poll'='null'::jsonb) then raise exception 'invalid_draft' using errcode='22023'; end if;
    if normalized->>'audience'='circle' and not exists(select 1 from public.circles where id=(normalized->>'circleId')::uuid and owner_id=me) then raise exception 'permission_changed' using errcode='42501'; end if;
    if p_publish_at<now()+interval '2 minutes' or p_publish_at>now()+interval '90 days' then raise exception 'invalid_schedule' using errcode='22023'; end if;
    if not exists(select 1 from lumyn_private.publication_worker where last_seen_at>now()-interval '5 minutes') then raise exception 'worker_unavailable' using errcode='55000'; end if;
  end if;
  perform lumyn_private.consume_write_limit('publication_drafts',60);
  insert into public.publication_drafts(id,author_id,value,status,publish_at,timezone,approved_aal)
  values(p_id,me,normalized,case when p_publish_at is null then 'draft' else 'scheduled' end,p_publish_at,p_timezone,coalesce(auth.jwt()->>'aal','aal1'))
  on conflict(id) do update set value=excluded.value,status=excluded.status,publish_at=excluded.publish_at,timezone=excluded.timezone,approved_aal=excluded.approved_aal,revision=publication_drafts.revision+1,updated_at=now(),error_code=null,attempts=0,retry_at=null
  returning * into item;
  return item;
end $$;
revoke all on function lumyn_private.store_publication(uuid,integer,jsonb,timestamptz,text) from public,anon,authenticated,service_role;

create or replace function public.save_publication_draft(p_id uuid,p_revision integer,p_value jsonb,p_publish_at timestamptz default null,p_timezone text default 'UTC')
returns jsonb language sql security definer set search_path='' as $$select to_jsonb(lumyn_private.store_publication(p_id,p_revision,p_value,p_publish_at,p_timezone))$$;
revoke all on function public.save_publication_draft(uuid,integer,jsonb,timestamptz,text) from public,anon;
grant execute on function public.save_publication_draft(uuid,integer,jsonb,timestamptz,text) to authenticated;

create or replace function lumyn_private.publish_publication(p_id uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare item public.publication_drafts; v jsonb; media jsonb:='[]'::jsonb; options jsonb; path text; mime text; circle uuid; prior public.posts; created uuid;
begin
  select * into item from public.publication_drafts where id=p_id for update;
  if not found or item.author_id is distinct from auth.uid() then raise exception 'forbidden' using errcode='42501'; end if;
  if item.status='published' then return item.post_id; end if;
  if not public.lumyn_mfa_allowed() or not public.lumyn_account_active() or not exists(select 1 from public.profiles where id=item.author_id and onboarded_at is not null) then raise exception 'permission_changed' using errcode='42501'; end if;
  v:=item.value;
  if not coalesce(lumyn_private.valid_publication_value(v),false) then raise exception 'invalid_draft' using errcode='22023'; end if;
  if length(v->>'text')>(case when v->'image'<>'null'::jsonb or v->'code'<>'null'::jsonb or v->'poll'<>'null'::jsonb then 500 else 2000 end) then raise exception 'invalid_draft' using errcode='22023'; end if;
  if v->>'audience'='circle' then
    circle:=(v->>'circleId')::uuid;
    if circle is null or not exists(select 1 from public.circles where id=circle and owner_id=item.author_id) then raise exception 'permission_changed' using errcode='42501'; end if;
  end if;
  if v->'image'<>'null'::jsonb then
    mime:=lumyn_private.publication_media(v->>'image',item.author_id);
    media:=media||jsonb_build_array(jsonb_strip_nulls(jsonb_build_object('type',case when mime like 'video/%' then 'video' else 'image' end,'url',v->>'image','mime',case when mime like 'video/%' then mime end,'width',v#>'{imageMeta,width}','height',v#>'{imageMeta,height}')));
  end if;
  if length(trim(coalesce(v#>>'{code,code}','')))>0 then media:=media||jsonb_build_array(jsonb_build_object('type','code','lang',v#>>'{code,lang}','code',v#>>'{code,code}')); end if;
  if v->'poll'<>'null'::jsonb then
    select coalesce(jsonb_agg(trim(p#>>'{}') order by ord),'[]'::jsonb) into options from jsonb_array_elements(v->'poll') with ordinality a(p,ord) where length(trim(p#>>'{}'))>0;
    if jsonb_array_length(options)<2 then raise exception 'invalid_poll' using errcode='22023'; end if;
    media:=media||jsonb_build_array(jsonb_build_object('type','poll','options',options));
  end if;
  if trim(v->>'text')='' and jsonb_array_length(media)=0 then raise exception 'empty_post' using errcode='22023'; end if;
  insert into public.posts(id,author_id,content,media,mode,audience,circle_id)
  values(item.id,item.author_id,trim(v->>'text'),media,(v->>'mode')::public.post_mode,(v->>'audience')::public.post_audience,circle)
  on conflict(id) do nothing returning id into created;
  if created is null then
    select * into prior from public.posts where id=item.id;
    if prior.author_id is distinct from item.author_id or prior.content is distinct from trim(v->>'text') or prior.media is distinct from media or prior.mode::text is distinct from v->>'mode' or prior.audience::text is distinct from v->>'audience' or prior.circle_id is distinct from circle or prior.community_id is not null or prior.reply_to is not null or prior.repost_of is not null then raise exception 'publication_conflict' using errcode='23505'; end if;
  end if;
  update public.publication_drafts set status='published',post_id=item.id,error_code=null,revision=revision+1,updated_at=now(),retry_at=null where id=item.id;
  return item.id;
end $$;
revoke all on function lumyn_private.publish_publication(uuid) from public,anon,authenticated,service_role;

create or replace function public.publish_publication_draft(p_id uuid,p_revision integer,p_value jsonb)
returns uuid language plpgsql security definer set search_path='' as $$
declare prior public.publication_drafts;
begin
  if auth.uid() is null or not public.lumyn_mfa_allowed() or not public.lumyn_account_active() or not public.lumyn_session_active() then raise exception 'forbidden' using errcode='42501'; end if;
  select * into prior from public.publication_drafts where id=p_id and author_id=auth.uid() for update;
  if found and prior.status='published' and prior.post_id is not null and prior.value=p_value-'request' then return prior.post_id; end if;
  perform lumyn_private.store_publication(p_id,p_revision,p_value,null,'UTC');
  return lumyn_private.publish_publication(p_id);
end $$;
revoke all on function public.publish_publication_draft(uuid,integer,jsonb) from public,anon;
grant execute on function public.publish_publication_draft(uuid,integer,jsonb) to authenticated;

create or replace function public.change_publication_draft(p_id uuid,p_revision integer,p_action text)
returns void language plpgsql security definer set search_path='' as $$
declare item public.publication_drafts;
begin
  if auth.uid() is null or not public.lumyn_mfa_allowed() or not public.lumyn_account_active() or not public.lumyn_session_active() then raise exception 'forbidden' using errcode='42501'; end if;
  select * into item from public.publication_drafts where id=p_id and author_id=auth.uid() for update;
  if not found then raise exception 'forbidden' using errcode='42501'; end if;
  if item.revision<>p_revision then raise exception 'draft_conflict' using errcode='40001'; end if;
  if p_action='delete' and item.status<>'published' then delete from public.publication_drafts where id=p_id;
  elsif p_action='cancel' and item.status in ('scheduled','failed') then update public.publication_drafts set status='draft',publish_at=null,error_code=null,revision=revision+1,updated_at=now(),retry_at=null where id=p_id;
  else raise exception 'invalid_action' using errcode='22023'; end if;
end $$;
revoke all on function public.change_publication_draft(uuid,integer,text) from public,anon;
grant execute on function public.change_publication_draft(uuid,integer,text) to authenticated;

create or replace function public.publish_due_publications(p_limit integer default 10)
returns jsonb language plpgsql security definer set search_path='' as $$
declare item public.publication_drafts; published integer:=0; failed integer:=0; claims text:=current_setting('request.jwt.claims',true); sub text:=current_setting('request.jwt.claim.sub',true); context jsonb; message text;
begin
  insert into lumyn_private.publication_worker(id,last_seen_at) values(true,now()) on conflict(id) do update set last_seen_at=excluded.last_seen_at;
  for item in select * from public.publication_drafts where status='scheduled' and publish_at<=now() and (retry_at is null or retry_at<=now()) order by publish_at,id for update skip locked limit least(greatest(coalesce(p_limit,10),1),20) loop
    begin
      context:=jsonb_build_object('sub',item.author_id,'role','authenticated','aal',item.approved_aal);
      perform set_config('request.jwt.claims',context::text,true);perform set_config('request.jwt.claim.sub',item.author_id::text,true);
      perform lumyn_private.consume_write_limit('posts',30);
      context:=context||jsonb_build_object('role','service_role');perform set_config('request.jwt.claims',context::text,true);
      perform lumyn_private.publish_publication(item.id);published:=published+1;
    exception when others then
      get stacked diagnostics message=message_text;
      update public.publication_drafts set status=case when message='rate_limit_exceeded' and attempts<4 then 'scheduled' else 'failed' end,
        error_code=case when message in ('rate_limit_exceeded','permission_changed','media_unavailable','invalid_poll','empty_post','publication_conflict','invalid_draft') then message else 'publication_failed' end,
        attempts=attempts+1,revision=revision+1,retry_at=case when message='rate_limit_exceeded' and attempts<4 then now()+interval '1 minute' else null end,updated_at=now() where id=item.id;
      failed:=failed+1;
    end;
    perform set_config('request.jwt.claims',coalesce(claims,''),true);perform set_config('request.jwt.claim.sub',coalesce(sub,''),true);
  end loop;
  return jsonb_build_object('published',published,'failed',failed);
end $$;
revoke all on function public.publish_due_publications(integer) from public,anon,authenticated;
grant execute on function public.publish_due_publications(integer) to service_role;
notify pgrst,'reload schema';
commit;

begin;
do $$
declare target regprocedure;
begin
  foreach target in array array[
    'lumyn_private.store_publication(uuid,integer,jsonb,timestamptz,text)'::regprocedure,
    'public.change_publication_draft(uuid,integer,text)'::regprocedure
  ] loop
    execute replace(pg_get_functiondef(target), 'errcode=''40001''', 'errcode=''22023''');
  end loop;
end $$;
notify pgrst,'reload schema';
commit;

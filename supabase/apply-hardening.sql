begin;
create schema if not exists lumyn_private;
revoke all on schema lumyn_private from public,anon,authenticated;
create table if not exists lumyn_private.schema_restore_points (
  label text primary key, captured_at timestamptz not null default now(), state jsonb not null
);
revoke all on lumyn_private.schema_restore_points from public,anon,authenticated,service_role;
insert into lumyn_private.schema_restore_points(label,state)
select 'hardening-0030-0033-v1',jsonb_build_object(
  'functions',(select coalesce(jsonb_agg(pg_get_functiondef(p.oid)),'[]'::jsonb) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('is_admin','delete_my_account')),
  'policies',(select coalesce(jsonb_agg(to_jsonb(p)),'[]'::jsonb) from pg_policies p where schemaname in ('public','storage')),
  'authenticator_config',(select to_jsonb(rolconfig) from pg_roles where rolname='authenticator'),
  'bucket_public',(select to_jsonb(public) from storage.buckets where id='post-media')
) on conflict(label) do nothing;


create schema if not exists lumyn_private;
revoke all on schema lumyn_private from public, anon, authenticated;

create or replace function public.lumyn_mfa_allowed()
returns boolean language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and (
    coalesce(auth.jwt()->>'aal', 'aal1') = 'aal2'
    or not exists (select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.status = 'verified')
  )
$$;
revoke all on function public.lumyn_mfa_allowed() from public;
grant execute on function public.lumyn_mfa_allowed() to anon, authenticated, service_role;

create or replace function public.lumyn_account_active()
returns boolean language sql stable security definer set search_path = '' as $$ select true $$;
revoke all on function public.lumyn_account_active() from public;
grant execute on function public.lumyn_account_active() to anon, authenticated, service_role;

do $$ declare item record; begin
  for item in select n.nspname, c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where c.relkind = 'r' and c.relrowsecurity and (n.nspname = 'public' or (n.nspname = 'storage' and c.relname = 'objects'))
  loop
    execute format('drop policy if exists lumyn_verified_session on %I.%I', item.nspname, item.relname);
    execute format('create policy lumyn_verified_session on %I.%I as restrictive for all to authenticated using ((select public.lumyn_mfa_allowed()) and (select public.lumyn_account_active())) with check ((select public.lumyn_mfa_allowed()) and (select public.lumyn_account_active()))', item.nspname, item.relname);
  end loop;
end $$;

create or replace function public.lumyn_request_guard()
returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or coalesce(auth.jwt()->>'role','') = 'service_role' then return; end if;
  if not public.lumyn_mfa_allowed() then
    raise exception 'mfa_required' using errcode = '42501';
  end if;
  if not public.lumyn_account_active()
    and coalesce(current_setting('request.path', true), '') not in ('/rpc/account_deletion_status', '/rpc/request_account_deletion', 'rpc/account_deletion_status', 'rpc/request_account_deletion') then
    raise exception 'account_deletion_pending' using errcode = '42501';
  end if;
end $$;
revoke all on function public.lumyn_request_guard() from public;
grant execute on function public.lumyn_request_guard() to anon, authenticated, service_role;

do $$ declare previous text; begin
  select substr(setting, length('pgrst.db_pre_request=') + 1) into previous
    from pg_roles r cross join unnest(coalesce(r.rolconfig, '{}'::text[])) setting
    where r.rolname = 'authenticator' and setting like 'pgrst.db_pre_request=%';
  if coalesce(previous, '') not in ('', 'public.lumyn_request_guard') then
    raise exception 'Existing PostgREST pre-request hook (%) must be composed with lumyn_request_guard before applying this migration', previous;
  end if;
  alter role authenticator set pgrst.db_pre_request = 'public.lumyn_request_guard';
end $$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select public.lumyn_mfa_allowed() and public.lumyn_account_active()
    and coalesce((select p.is_admin from public.profiles p where p.id = auth.uid()), false)
$$;
notify pgrst, 'reload config';


create or replace function public.can_access_post_media(p_name text)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((auth.uid() is null or (public.lumyn_mfa_allowed() and public.lumyn_account_active())) and (
    split_part(p_name, '/', 1) = auth.uid()::text
    or exists (
      select 1 from public.posts p cross join lateral jsonb_array_elements(coalesce(p.media, '[]'::jsonb)) m
      where p.author_id::text = split_part(p_name, '/', 1)
        and public.can_view_post(p.id)
        and m->>'type' in ('image', 'video')
        and (m->>'url' = '/api/media/post-media/' || p_name
          or split_part(split_part(m->>'url', '/storage/v1/object/public/post-media/', 2), '?', 1) = p_name)
    ) or exists (
      select 1 from public.messages msg join public.conversation_members cm on cm.conversation_id=msg.conversation_id
      cross join lateral regexp_split_to_table(msg.content, '[[:space:]<>()[\]"'']+') token
      where cm.user_id=auth.uid() and msg.sender_id::text=split_part(p_name,'/',1)
        and (split_part(token,'?',1)='/api/media/post-media/'||p_name or split_part(split_part(token,'/storage/v1/object/public/post-media/',2),'?',1)=p_name)
    )
  ), false)
$$;
revoke all on function public.can_access_post_media(text) from public;
grant execute on function public.can_access_post_media(text) to anon, authenticated;
drop policy if exists post_media_authorized_read on storage.objects;
create policy post_media_authorized_read on storage.objects for select to anon, authenticated
  using (bucket_id = 'post-media' and public.can_access_post_media(name));
drop policy if exists post_media_audience on storage.objects;
create policy post_media_audience on storage.objects as restrictive for select to anon, authenticated
  using (bucket_id <> 'post-media' or public.can_access_post_media(name));

create or replace function lumyn_private.activate_private_post_media()
returns void language plpgsql security definer set search_path = '' as $$
begin
  update storage.buckets set public = false where id = 'post-media';
  if not found then raise exception 'post-media bucket missing'; end if;
end $$;
revoke all on function lumyn_private.activate_private_post_media() from public, anon, authenticated, service_role;

create table if not exists lumyn_private.account_deletion_jobs (
  id uuid primary key default gen_random_uuid(), user_id uuid not null unique,
  status text not null default 'pending' check(status in ('pending','processing','failed','done')),
  attempts integer not null default 0, lease uuid, locked_until timestamptz,
  retry_at timestamptz not null default now(), error_code text,
  created_at timestamptz not null default now(), completed_at timestamptz
);
revoke all on lumyn_private.account_deletion_jobs from public, anon, authenticated, service_role;

create or replace function public.lumyn_account_active()
returns boolean language sql stable security definer set search_path = '' as $$
  select not exists(select 1 from lumyn_private.account_deletion_jobs j where j.user_id = auth.uid())
$$;

create or replace function public.request_account_deletion(p_username text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); job uuid;
begin
  if me is null or not public.lumyn_mfa_allowed() then raise exception 'forbidden' using errcode='42501'; end if;
  select id into job from lumyn_private.account_deletion_jobs where user_id = me;
  if job is not null then return job; end if;
  if not exists(select 1 from public.profiles where id = me and username = lower(trim(p_username))) then
    raise exception 'username confirmation failed' using errcode='22023';
  end if;
  insert into lumyn_private.account_deletion_jobs(user_id) values(me) on conflict(user_id) do nothing;
  select id into job from lumyn_private.account_deletion_jobs where user_id=me;
  return job;
end $$;

create or replace function public.account_deletion_status()
returns table(status text, created_at timestamptz, completed_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select j.status,j.created_at,j.completed_at from lumyn_private.account_deletion_jobs j where j.user_id=auth.uid()
$$;

create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = '' as $$
begin perform public.request_account_deletion((select username from public.profiles where id=auth.uid())); end $$;

create or replace function public.claim_account_deletion()
returns table(job_id uuid, user_id uuid, lease uuid)
language plpgsql security definer set search_path = '' as $$
declare chosen uuid;
begin
  select j.id into chosen from lumyn_private.account_deletion_jobs j
    where j.status <> 'done' and j.attempts < 20 and j.retry_at <= now()
      and (j.locked_until is null or j.locked_until < now())
    order by j.created_at for update skip locked limit 1;
  if chosen is null then return; end if;
  return query update lumyn_private.account_deletion_jobs j set status='processing', attempts=j.attempts+1,
    lease=gen_random_uuid(), locked_until=now()+interval '5 minutes', error_code=null
    where j.id=chosen returning j.id,j.user_id,j.lease;
end $$;

create or replace function public.account_deletion_files(p_job uuid, p_lease uuid)
returns table(bucket_id text,name text) language sql stable security definer set search_path = '' as $$
  select o.bucket_id,o.name from storage.objects o join lumyn_private.account_deletion_jobs j on j.id=p_job
    where j.lease=p_lease and j.status='processing' and j.locked_until>now()
      and ((o.bucket_id='chat-files' and split_part(o.name,'/',2)=j.user_id::text)
        or (o.bucket_id<>'chat-files' and split_part(o.name,'/',1)=j.user_id::text))
    order by o.bucket_id,o.name limit 200
$$;

create or replace function public.finish_account_deletion(p_job uuid,p_lease uuid,p_error text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare job lumyn_private.account_deletion_jobs;
begin
  select * into job from lumyn_private.account_deletion_jobs where id=p_job and lease=p_lease and status='processing' for update;
  if not found or job.locked_until <= now() then raise exception 'deletion lease expired'; end if;
  if p_error is null and exists(select 1 from auth.users where id=job.user_id) then raise exception 'auth user still exists'; end if;
  if p_error is null and exists(select 1 from public.account_deletion_files(p_job,p_lease)) then raise exception 'files still exist'; end if;
  update lumyn_private.account_deletion_jobs set
    status=case when p_error is null then 'done' else 'failed' end,
    completed_at=case when p_error is null then now() else null end,
    error_code=case when p_error is null then null else left(p_error,80) end,
    locked_until=null, lease=null,
    retry_at=now()+make_interval(secs=>least(3600,30*power(2,least(job.attempts,6)))::integer)
    where id=p_job;
end $$;

create or replace function public.renew_account_deletion(p_job uuid,p_lease uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  update lumyn_private.account_deletion_jobs set locked_until=now()+interval '5 minutes'
    where id=p_job and lease=p_lease and status='processing' and locked_until>now();
  return found;
end $$;

revoke all on function public.request_account_deletion(text), public.account_deletion_status(), public.delete_my_account() from public, anon;
grant execute on function public.request_account_deletion(text), public.account_deletion_status(), public.delete_my_account() to authenticated;
revoke all on function public.claim_account_deletion(), public.account_deletion_files(uuid,uuid), public.finish_account_deletion(uuid,uuid,text) from public, anon, authenticated;
grant execute on function public.claim_account_deletion(), public.account_deletion_files(uuid,uuid), public.finish_account_deletion(uuid,uuid,text) to service_role;
revoke all on function public.renew_account_deletion(uuid,uuid) from public, anon, authenticated;
grant execute on function public.renew_account_deletion(uuid,uuid) to service_role;

create table if not exists lumyn_private.write_limits (
  user_id uuid not null, action text not null, window_start timestamptz not null,
  hits integer not null, primary key(user_id,action,window_start)
);
revoke all on lumyn_private.write_limits from public,anon,authenticated,service_role;

create or replace function lumyn_private.consume_write_limit(p_action text,p_limit integer)
returns void language plpgsql security definer set search_path='' as $$
declare counter_hits integer;
begin
  if auth.uid() is null or coalesce(auth.jwt()->>'role','')='service_role' then return; end if;
  insert into lumyn_private.write_limits as limits(user_id,action,window_start,hits)
    values(auth.uid(),p_action,date_trunc('minute',now()),1)
    on conflict(user_id,action,window_start) do update set hits=limits.hits+1 returning limits.hits into counter_hits;
  if counter_hits>p_limit then raise exception 'rate_limit_exceeded' using errcode='P0001',hint='Спробуйте знову за хвилину'; end if;
  delete from lumyn_private.write_limits where ctid in (select ctid from lumyn_private.write_limits where window_start<now()-interval '1 day' limit 100);
end $$;
revoke all on function lumyn_private.consume_write_limit(text,integer) from public,anon,authenticated,service_role;

create or replace function public.lumyn_request_guard()
returns void language plpgsql security definer set search_path='' as $$
declare path text:=trim(leading '/' from coalesce(current_setting('request.path',true),'')); method text:=coalesce(current_setting('request.method',true),'GET');
begin
  if auth.uid() is null or coalesce(auth.jwt()->>'role','')='service_role' then return; end if;
  if not public.lumyn_mfa_allowed() then raise exception 'mfa_required' using errcode='42501'; end if;
  if not public.lumyn_account_active() and path not in ('rpc/account_deletion_status','rpc/request_account_deletion') then
    raise exception 'account_deletion_pending' using errcode='42501';
  end if;
  if method in ('POST','PUT','PATCH','DELETE') and current_setting('transaction_read_only') = 'off' then
    perform lumyn_private.consume_write_limit('api_writes',600);
  end if;
end $$;

create or replace function lumyn_private.limit_content_writes()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  perform lumyn_private.consume_write_limit(tg_table_name,case tg_table_name when 'posts' then 30 when 'messages' then 120 else 180 end);
  return new;
end $$;
revoke all on function lumyn_private.limit_content_writes() from public,anon,authenticated,service_role;
do $$ declare item text; begin
  foreach item in array array['posts','messages','lights'] loop
    if to_regclass('public.'||item) is not null then
      execute format('drop trigger if exists lumyn_content_limit on public.%I',item);
      execute format('create trigger lumyn_content_limit before insert on public.%I for each row execute function lumyn_private.limit_content_writes()',item);
    end if;
  end loop;
end $$;

create or replace function lumyn_private.limit_uploads()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is not null and coalesce(auth.jwt()->>'role','')<>'service_role' then
    if not public.lumyn_mfa_allowed() or not public.lumyn_account_active() then raise exception 'forbidden' using errcode='42501'; end if;
    perform lumyn_private.consume_write_limit('uploads',30);
  end if;
  return new;
end $$;
revoke all on function lumyn_private.limit_uploads() from public,anon,authenticated,service_role;
drop trigger if exists lumyn_upload_limit on storage.objects;
create trigger lumyn_upload_limit before insert on storage.objects for each row execute function lumyn_private.limit_uploads();
notify pgrst,'reload config';

commit;

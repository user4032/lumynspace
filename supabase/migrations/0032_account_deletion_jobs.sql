begin;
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

-- Replace the old immediate-delete RPC, including callers running an older client.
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
commit;

begin;

create table if not exists lumyn_private.revoked_sessions (
  session_id uuid primary key references auth.sessions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  revoked_at timestamptz not null default now()
);
create table if not exists lumyn_private.session_activity (
  session_id uuid primary key references auth.sessions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  user_agent text not null default '' check (length(user_agent) <= 512),
  last_seen_at timestamptz not null default now()
);
revoke all on lumyn_private.revoked_sessions, lumyn_private.session_activity from public, anon, authenticated, service_role;

create or replace function public.lumyn_session_active()
returns boolean language sql stable security definer set search_path = '' as $$
  select case when auth.uid() is null or coalesce(auth.jwt()->>'role','') = 'service_role' then true else
    exists(select 1 from auth.sessions s where s.user_id = auth.uid() and s.id::text = auth.jwt()->>'session_id'
      and (nullif(to_jsonb(s)->>'not_after','') is null or (to_jsonb(s)->>'not_after')::timestamptz > now()))
    and not exists(select 1 from lumyn_private.revoked_sessions r where r.user_id = auth.uid() and r.session_id::text = auth.jwt()->>'session_id') end
$$;
revoke all on function public.lumyn_session_active() from public;
grant execute on function public.lumyn_session_active() to anon, authenticated, service_role;

create or replace function public.my_session_status()
returns boolean language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and public.lumyn_session_active()
$$;
revoke all on function public.my_session_status() from public, anon;
grant execute on function public.my_session_status() to authenticated;

create or replace function public.touch_my_session(p_user_agent text default '')
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.lumyn_session_active() or not public.lumyn_mfa_allowed() or not public.lumyn_account_active() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  insert into lumyn_private.session_activity(session_id,user_id,user_agent)
    select s.id,s.user_id,left(coalesce(p_user_agent,''),512) from auth.sessions s
    where s.user_id = auth.uid() and s.id::text = auth.jwt()->>'session_id'
    on conflict(session_id) do update set user_agent = excluded.user_agent,last_seen_at = now();
end $$;
revoke all on function public.touch_my_session(text) from public, anon;
grant execute on function public.touch_my_session(text) to authenticated;

create or replace function public.my_device_sessions()
returns table(id uuid, user_agent text, created_at timestamptz, last_seen_at timestamptz, is_current boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.lumyn_session_active() or not public.lumyn_mfa_allowed() or not public.lumyn_account_active() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return query select s.id,coalesce(nullif(a.user_agent,''),to_jsonb(s)->>'user_agent',''),s.created_at,
    coalesce(a.last_seen_at,s.updated_at,s.created_at),s.id::text = auth.jwt()->>'session_id'
    from auth.sessions s left join lumyn_private.session_activity a on a.session_id = s.id
    where s.user_id = auth.uid() and (nullif(to_jsonb(s)->>'not_after','') is null or (to_jsonb(s)->>'not_after')::timestamptz > now())
      and not exists(select 1 from lumyn_private.revoked_sessions r where r.session_id = s.id)
    order by (s.id::text = auth.jwt()->>'session_id') desc,coalesce(a.last_seen_at,s.updated_at,s.created_at) desc;
end $$;
revoke all on function public.my_device_sessions() from public, anon;
grant execute on function public.my_device_sessions() to authenticated;

create or replace function public.revoke_my_session(p_session uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.lumyn_session_active() or not public.lumyn_mfa_allowed() or not public.lumyn_account_active() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_session::text = auth.jwt()->>'session_id' then raise exception 'use_local_signout'; end if;
  if not exists(select 1 from auth.sessions s where s.id = p_session and s.user_id = auth.uid()) then return false; end if;
  insert into lumyn_private.revoked_sessions(session_id,user_id) values(p_session,auth.uid()) on conflict do nothing;
  return true;
end $$;
revoke all on function public.revoke_my_session(uuid) from public, anon;
grant execute on function public.revoke_my_session(uuid) to authenticated;

create or replace function public.revoke_other_sessions()
returns integer language plpgsql security definer set search_path = '' as $$
declare affected integer;
begin
  if auth.uid() is null or not public.lumyn_session_active() or not public.lumyn_mfa_allowed() or not public.lumyn_account_active() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  insert into lumyn_private.revoked_sessions(session_id,user_id)
    select s.id,s.user_id from auth.sessions s where s.user_id = auth.uid() and s.id::text <> auth.jwt()->>'session_id'
    on conflict do nothing;
  get diagnostics affected = row_count;
  return affected;
end $$;
revoke all on function public.revoke_other_sessions() from public, anon;
grant execute on function public.revoke_other_sessions() to authenticated;

create or replace function public.lumyn_request_guard()
returns void language plpgsql security definer set search_path='' as $$
declare path text:=trim(leading '/' from coalesce(current_setting('request.path',true),'')); method text:=coalesce(current_setting('request.method',true),'GET');
begin
  if auth.uid() is null or coalesce(auth.jwt()->>'role','')='service_role' then return; end if;
  if not public.lumyn_session_active() then raise exception 'session_revoked' using errcode='42501'; end if;
  if not public.lumyn_mfa_allowed() then raise exception 'mfa_required' using errcode='42501'; end if;
  if not public.lumyn_account_active() and path not in ('rpc/account_deletion_status','rpc/request_account_deletion') then
    raise exception 'account_deletion_pending' using errcode='42501';
  end if;
  if method in ('POST','PUT','PATCH','DELETE') and current_setting('transaction_read_only') = 'off' then
    perform lumyn_private.consume_write_limit('api_writes',600);
  end if;
end $$;

do $$ declare item record; begin
  for item in select n.nspname,c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where c.relkind = 'r' and c.relrowsecurity and (n.nspname = 'public' or (n.nspname = 'storage' and c.relname = 'objects'))
  loop
    execute format('drop policy if exists lumyn_active_session on %I.%I',item.nspname,item.relname);
    execute format('create policy lumyn_active_session on %I.%I as restrictive for all to authenticated using ((select public.lumyn_session_active())) with check ((select public.lumyn_session_active()))',item.nspname,item.relname);
  end loop;
end $$;
notify pgrst,'reload schema';
commit;

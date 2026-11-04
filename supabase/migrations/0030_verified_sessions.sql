-- Optional MFA: preserve password-only accounts; require aal2 for enrolled users.
-- Test before production. Existing custom PostgREST hooks are never overwritten.
begin;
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

-- Definer RPCs may bypass table RLS. A Data API pre-request hook covers them too.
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
commit;

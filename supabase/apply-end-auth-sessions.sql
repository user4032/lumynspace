begin;

create or replace function public.revoke_my_session(p_session uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare affected integer;
begin
  if auth.uid() is null or not public.lumyn_session_active() or not public.lumyn_mfa_allowed() or not public.lumyn_account_active() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_session::text = auth.jwt()->>'session_id' then raise exception 'use_local_signout'; end if;
  delete from auth.sessions s where s.id = p_session and s.user_id = auth.uid();
  get diagnostics affected = row_count;
  return affected > 0;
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
  delete from auth.sessions s where s.user_id = auth.uid() and s.id::text <> auth.jwt()->>'session_id';
  get diagnostics affected = row_count;
  return affected;
end $$;
revoke all on function public.revoke_other_sessions() from public, anon;
grant execute on function public.revoke_other_sessions() to authenticated;

notify pgrst,'reload schema';
commit;

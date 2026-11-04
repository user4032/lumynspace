-- Private notification/focus preferences. Additive and repeatable; no content is deleted.
begin;
create table if not exists public.user_preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  settings jsonb not null default '{}'::jsonb check (jsonb_typeof(settings) = 'object' and octet_length(settings::text) < 8192)
);
create table if not exists public.post_thread_mutes (
  user_id uuid not null references public.profiles(id) on delete cascade,
  post_id uuid not null references public.posts(id) on delete cascade,
  primary key (user_id, post_id)
);
alter table public.user_preferences enable row level security;
alter table public.post_thread_mutes enable row level security;
drop policy if exists preferences_own on public.user_preferences;
create policy preferences_own on public.user_preferences for all to authenticated
  using(user_id = (select auth.uid())) with check(user_id = (select auth.uid()));
drop policy if exists thread_mutes_own on public.post_thread_mutes;
create policy thread_mutes_own on public.post_thread_mutes for all to authenticated
  using(user_id = (select auth.uid())) with check(user_id = (select auth.uid()) and exists(select 1 from public.posts where id = post_id));
grant select,insert,update,delete on public.user_preferences,public.post_thread_mutes to authenticated;
grant select on public.user_preferences,public.post_thread_mutes to service_role;
revoke all on public.user_preferences,public.post_thread_mutes from anon;

create or replace function public.is_thread_muted(p_user uuid,p_post uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  with recursive ancestors as (
    select p.id,p.reply_to,1 as depth from public.posts p where p.id=p_post
    union all select p.id,p.reply_to,a.depth+1 from public.posts p join ancestors a on p.id=a.reply_to where a.depth<100
  ) select exists(select 1 from public.post_thread_mutes m join ancestors a on a.id=m.post_id where m.user_id=p_user)
$$;
revoke all on function public.is_thread_muted(uuid,uuid) from public,anon,authenticated;
grant execute on function public.is_thread_muted(uuid,uuid) to service_role;

create or replace function public.patch_calm_preferences(p_patch jsonb)
returns jsonb language sql security invoker set search_path = '' as $$
  insert into public.user_preferences(user_id,settings) values(auth.uid(),p_patch)
  on conflict(user_id) do update set settings=public.user_preferences.settings || excluded.settings
  returning settings
$$;
revoke all on function public.patch_calm_preferences(jsonb) from public,anon;
grant execute on function public.patch_calm_preferences(jsonb) to authenticated;

-- Keep the existing blocked/muted-user guard; this adds delivery preferences.
create or replace function public.calm_notifications_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
declare prefs jsonb; category text;
begin
  select settings into prefs from public.user_preferences where user_id = new.recipient_id;
  category := case new.type::text when 'light' then 'light' when 'repost' then 'light'
    when 'reply' then 'replies' when 'follow' then 'follows' when 'follow_request' then 'follows'
    when 'friend_joined' then 'friends' when 'message' then 'messages' else null end;
  if category is not null and prefs -> category = 'false'::jsonb then return null; end if;
  if new.post_id is not null and public.is_thread_muted(new.recipient_id,new.post_id) then return null; end if;
  if new.conversation_id is not null and exists(select 1 from public.conversation_members where user_id = new.recipient_id and conversation_id = new.conversation_id and muted) then return null; end if;
  return new;
end $$;
revoke all on function public.calm_notifications_guard() from public,anon,authenticated;
drop trigger if exists notifications_calm_guard on public.notifications;
create trigger notifications_calm_guard before insert or update of agg_count on public.notifications
  for each row execute function public.calm_notifications_guard();

-- Preserve the existing MFA/account requirements on new tables too.
do $$ declare tab text; begin
  if to_regprocedure('public.lumyn_mfa_allowed()') is null or to_regprocedure('public.lumyn_account_active()') is null then
    raise exception 'Apply the verified-session hardening migrations before 0034';
  end if;
  foreach tab in array array['user_preferences','post_thread_mutes'] loop
    execute format('drop policy if exists lumyn_verified_session on public.%I',tab);
    execute format('create policy lumyn_verified_session on public.%I as restrictive for all to authenticated using ((select public.lumyn_mfa_allowed()) and (select public.lumyn_account_active())) with check ((select public.lumyn_mfa_allowed()) and (select public.lumyn_account_active()))',tab);
  end loop;
end $$;
notify pgrst, 'reload schema';
commit;

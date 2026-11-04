-- Run as postgres in Supabase SQL Editor. Additive migrations; existing posts remain unchanged.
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

-- Project pages, voluntary collaborators, subscriptions and linked updates.
begin;
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  title text not null check(char_length(title) between 1 and 100),
  description text not null default '' check(char_length(description) <= 3000),
  demo_url text not null default '' check(demo_url = '' or (demo_url ~ '^https?://' and char_length(demo_url) <= 500)),
  repository_url text not null default '' check(repository_url = '' or (repository_url ~ '^https?://' and char_length(repository_url) <= 500)),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.project_collaborators (
  project_id uuid not null references public.projects on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  accepted boolean not null default false,
  primary key(project_id,user_id)
);
create table if not exists public.project_follows (
  project_id uuid not null references public.projects on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  primary key(project_id,user_id)
);
create table if not exists public.project_updates (
  project_id uuid not null references public.projects on delete cascade,
  post_id uuid not null unique references public.posts on delete cascade,
  created_at timestamptz not null default now(),
  primary key(project_id,post_id)
);
create table if not exists public.post_contexts (
  post_id uuid primary key references public.posts on delete cascade,
  kind text not null check(kind in ('progress','help','testing','release')),
  question text not null default '' check(char_length(question) <= 500)
);
create index if not exists projects_recent on public.projects(created_at desc);
create index if not exists project_updates_recent on public.project_updates(project_id,created_at desc);

create or replace function public.can_edit_project(p_project uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.lumyn_mfa_allowed() and public.lumyn_account_active() and exists (
    select 1 from public.projects p where p.id = p_project and (p.owner_id = auth.uid() or exists(
      select 1 from public.project_collaborators c where c.project_id = p.id and c.user_id = auth.uid() and c.accepted
        and not public.is_blocked_between(p.owner_id,auth.uid())
    ))
  )
$$;
create or replace function public.can_view_project(p_project uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.lumyn_mfa_allowed() and public.lumyn_account_active() and exists (
    select 1 from public.projects p join public.profiles owner on owner.id = p.owner_id where p.id = p_project
      and not public.is_blocked_between(p.owner_id,auth.uid()) and (
        p.owner_id = auth.uid() or not owner.is_private or public.is_accepted_follower(auth.uid(),p.owner_id)
        or exists(select 1 from public.project_collaborators c where c.project_id = p.id and c.user_id = auth.uid())
      )
  )
$$;
revoke all on function public.can_view_project(uuid),public.can_edit_project(uuid) from public,anon;
grant execute on function public.can_view_project(uuid),public.can_edit_project(uuid) to authenticated,service_role;

alter table public.projects enable row level security;
alter table public.project_collaborators enable row level security;
alter table public.project_follows enable row level security;
alter table public.project_updates enable row level security;
alter table public.post_contexts enable row level security;

drop policy if exists projects_read on public.projects;
create policy projects_read on public.projects for select to authenticated using(owner_id = auth.uid() or public.can_view_project(id));
drop policy if exists projects_create on public.projects;
create policy projects_create on public.projects for insert to authenticated with check(owner_id = auth.uid());
drop policy if exists projects_edit on public.projects;
create policy projects_edit on public.projects for update to authenticated using(public.can_edit_project(id)) with check(public.can_edit_project(id));
drop policy if exists projects_delete on public.projects;
create policy projects_delete on public.projects for delete to authenticated using(owner_id = auth.uid());

drop policy if exists collaborators_read on public.project_collaborators;
create policy collaborators_read on public.project_collaborators for select to authenticated using(public.can_view_project(project_id));
drop policy if exists collaborators_invite on public.project_collaborators;
create policy collaborators_invite on public.project_collaborators for insert to authenticated with check(
  not accepted and user_id <> auth.uid() and exists(select 1 from public.projects p where p.id = project_id and p.owner_id = auth.uid())
  and not public.is_blocked_between(auth.uid(),user_id)
);
drop policy if exists collaborators_accept on public.project_collaborators;
create policy collaborators_accept on public.project_collaborators for update to authenticated using(user_id = auth.uid() and public.can_view_project(project_id)) with check(user_id = auth.uid() and public.can_view_project(project_id));
drop policy if exists collaborators_remove on public.project_collaborators;
create policy collaborators_remove on public.project_collaborators for delete to authenticated using(user_id = auth.uid() or exists(select 1 from public.projects p where p.id = project_id and p.owner_id = auth.uid()));

drop policy if exists project_follows_own on public.project_follows;
create policy project_follows_own on public.project_follows for all to authenticated using(user_id = auth.uid()) with check(user_id = auth.uid() and public.can_view_project(project_id));
drop policy if exists project_updates_read on public.project_updates;
create policy project_updates_read on public.project_updates for select to authenticated using(public.can_view_project(project_id) and exists(select 1 from public.posts where id = post_id));
drop policy if exists project_updates_add on public.project_updates;
create policy project_updates_add on public.project_updates for insert to authenticated with check(public.can_edit_project(project_id) and exists(select 1 from public.posts where id = post_id and author_id = auth.uid() and mode::text = 'permanent'));
drop policy if exists project_updates_remove on public.project_updates;
create policy project_updates_remove on public.project_updates for delete to authenticated using(public.can_edit_project(project_id));
drop policy if exists post_contexts_read on public.post_contexts;
create policy post_contexts_read on public.post_contexts for select to authenticated using(exists(select 1 from public.posts where id = post_id));
drop policy if exists post_contexts_own on public.post_contexts;
create policy post_contexts_own on public.post_contexts for all to authenticated using(exists(select 1 from public.posts where id = post_id and author_id = auth.uid())) with check(exists(select 1 from public.posts where id = post_id and author_id = auth.uid()));

grant select,insert,delete on public.projects to authenticated;
grant update(title,description,demo_url,repository_url,updated_at) on public.projects to authenticated;
grant select,insert,delete on public.project_collaborators to authenticated;
grant update(accepted) on public.project_collaborators to authenticated;
grant select,insert,delete on public.project_follows,public.project_updates to authenticated;
grant select,insert,update,delete on public.post_contexts to authenticated;
revoke all on public.projects,public.project_collaborators,public.project_follows,public.project_updates,public.post_contexts from anon;

-- One transaction: a failed link never leaves an orphaned published update.
create or replace function public.publish_project_update(p_project uuid,p_content text,p_request uuid,p_kind text default 'progress',p_question text default '')
returns uuid language plpgsql security invoker set search_path = '' as $$
declare project_owner uuid; private_owner boolean;
begin
  if not public.can_edit_project(p_project) then raise exception 'Project editing denied' using errcode='42501'; end if;
  if p_request is null or char_length(btrim(p_content)) not between 1 and 2000 then raise exception 'Invalid update' using errcode='22023'; end if;
  select p.owner_id,o.is_private into project_owner,private_owner from public.projects p join public.profiles o on o.id=p.owner_id where p.id=p_project;
  if private_owner and project_owner <> auth.uid() then raise exception 'Private project updates require the owner' using errcode='42501'; end if;
  insert into public.posts(id,author_id,content,mode,audience)
    values(p_request,auth.uid(),btrim(p_content),'permanent','public')
    on conflict(id) do nothing;
  if not exists(select 1 from public.posts where id=p_request and author_id=auth.uid() and content=btrim(p_content) and mode::text='permanent' and reply_to is null and repost_of is null) then
    raise exception 'Update request conflict' using errcode='23505';
  end if;
  insert into public.project_updates(project_id,post_id) values(p_project,p_request) on conflict(project_id,post_id) do nothing;
  insert into public.post_contexts(post_id,kind,question) values(p_request,p_kind,p_question)
    on conflict(post_id) do update set kind=excluded.kind,question=excluded.question;
  return p_request;
end $$;
revoke all on function public.publish_project_update(uuid,text,uuid,text,text) from public,anon;
grant execute on function public.publish_project_update(uuid,text,uuid,text,text) to authenticated;

do $$ declare tab text; begin
  foreach tab in array array['projects','project_collaborators','project_follows','project_updates','post_contexts'] loop
    execute format('drop policy if exists lumyn_verified_session on public.%I',tab);
    execute format('create policy lumyn_verified_session on public.%I as restrictive for all to authenticated using ((select public.lumyn_mfa_allowed()) and (select public.lumyn_account_active())) with check ((select public.lumyn_mfa_allowed()) and (select public.lumyn_account_active()))',tab);
  end loop;
end $$;
notify pgrst, 'reload schema';
commit;

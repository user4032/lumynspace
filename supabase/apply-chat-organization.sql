begin;

create table if not exists public.conversation_preferences (
  user_id uuid not null references public.profiles(id) on delete cascade,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  pinned_at timestamptz,
  archived boolean not null default false,
  unread_marked_at timestamptz,
  primary key(user_id,conversation_id)
);
alter table public.conversation_preferences enable row level security;
revoke all on public.conversation_preferences from public,anon,authenticated;
grant select on public.conversation_preferences to authenticated;
grant select,insert,update,delete on public.conversation_preferences to service_role;
drop policy if exists conversation_preferences_owner on public.conversation_preferences;
create policy conversation_preferences_owner on public.conversation_preferences for select to authenticated using (
  user_id=auth.uid() and public.lumyn_mfa_allowed() and public.lumyn_account_active() and public.lumyn_session_active() and public.is_conversation_member(conversation_id)
);

create or replace function public.set_conversation_preference(p_conversation uuid,p_action text,p_expected_unread timestamptz default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); result public.conversation_preferences;
begin
  if me is null or not public.lumyn_mfa_allowed() or not public.lumyn_account_active() or not public.lumyn_session_active() or not public.is_conversation_member(p_conversation)
    or not exists(select 1 from public.conversations where id=p_conversation and saved_for is null)
    then raise exception 'forbidden' using errcode='42501'; end if;
  if p_action is null or p_action not in ('pin','unpin','archive','unarchive','unread','clear-unread') then raise exception 'invalid_action' using errcode='22023'; end if;
  if p_action='clear-unread' then
    update public.conversation_preferences set unread_marked_at=null
    where user_id=me and conversation_id=p_conversation and unread_marked_at=p_expected_unread;
  else
    insert into public.conversation_preferences(user_id,conversation_id,pinned_at,archived,unread_marked_at)
    values(me,p_conversation,case when p_action='pin' then now() end,p_action='archive',case when p_action='unread' then now() end)
    on conflict(user_id,conversation_id) do update set
      pinned_at=case when p_action='pin' then coalesce(conversation_preferences.pinned_at,excluded.pinned_at) when p_action='unpin' then null else conversation_preferences.pinned_at end,
      archived=case when p_action='archive' then true when p_action='unarchive' then false else conversation_preferences.archived end,
      unread_marked_at=case when p_action='unread' then excluded.unread_marked_at else conversation_preferences.unread_marked_at end;
  end if;
  select * into result from public.conversation_preferences where user_id=me and conversation_id=p_conversation;
  return jsonb_build_object('pinnedAt',result.pinned_at,'archived',coalesce(result.archived,false),'markedUnreadAt',result.unread_marked_at);
end $$;
revoke all on function public.set_conversation_preference(uuid,text,timestamptz) from public,anon;
grant execute on function public.set_conversation_preference(uuid,text,timestamptz) to authenticated;

create or replace function public.search_chat_library(p_conversation uuid,p_kind text,p_query text default '',p_before_at timestamptz default null,p_before_id uuid default null)
returns setof public.messages language plpgsql stable security invoker set search_path='' as $$
begin
  if auth.uid() is null or not public.lumyn_mfa_allowed() or not public.lumyn_account_active() or not public.lumyn_session_active() or not public.is_conversation_member(p_conversation) then raise exception 'forbidden' using errcode='42501'; end if;
  if p_kind is null or p_kind not in ('photos','videos','files','links') or length(coalesce(p_query,''))>120 or (p_before_at is null)<>(p_before_id is null) then raise exception 'invalid_filter' using errcode='22023'; end if;
  return query select m.* from public.messages m
  where m.conversation_id=p_conversation
    and (p_before_at is null or (m.created_at,m.id)<(p_before_at,p_before_id))
    and (coalesce(p_query,'')='' or strpos(lower(m.content),lower(p_query))>0 or exists(
      select 1 from jsonb_array_elements(case when jsonb_typeof(m.attachments)='array' then m.attachments else '[]'::jsonb end) a where strpos(lower(a->>'name'),lower(p_query))>0
    ))
    and ((p_kind='links' and m.content ~* 'https?://')
      or (p_kind='photos' and m.content ~* 'https://[^[:space:]]*/storage/v1/object/public/[^[:space:]]*\.(png|jpe?g|gif|webp)')
      or exists(select 1 from jsonb_array_elements(case when jsonb_typeof(m.attachments)='array' then m.attachments else '[]'::jsonb end) a
        where a->>'kind'<>'story' and case p_kind
          when 'photos' then a->>'kind'='image' or a->>'mime' like 'image/%'
          when 'videos' then a->>'mime' like 'video/%'
          when 'files' then a->>'kind' in ('file','audio') and coalesce(a->>'mime','') not like 'image/%' and coalesce(a->>'mime','') not like 'video/%'
          else false end))
  order by m.created_at desc,m.id desc limit 41;
end $$;
revoke all on function public.search_chat_library(uuid,text,text,timestamptz,uuid) from public,anon;
grant execute on function public.search_chat_library(uuid,text,text,timestamptz,uuid) to authenticated;

notify pgrst,'reload schema';
commit;

begin;

alter table public.conversations add column if not exists description text not null default '' check(char_length(description)<=1000);
alter table public.conversations add column if not exists avatar_url text;
alter table public.messages add column if not exists system_event jsonb;
alter table public.messages add column if not exists forwarded_from jsonb;

create or replace function public.guard_chat_group_fields() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if (new.title,new.description,new.avatar_url) is distinct from (old.title,old.description,old.avatar_url) and (not old.is_group or auth.uid() is distinct from old.created_by or not public.is_conversation_member(old.id) or not public.lumyn_mfa_allowed() or not public.lumyn_account_active() or not public.lumyn_session_active()) then raise exception 'forbidden' using errcode='42501'; end if;
  return new;
end $$;
drop trigger if exists guard_chat_group_fields on public.conversations;
create trigger guard_chat_group_fields before update on public.conversations for each row execute function public.guard_chat_group_fields();

create or replace function public.guard_chat_context() returns trigger language plpgsql security definer set search_path='' as $$
declare original public.messages; author public.profiles; clean text; link text;
begin
  if tg_op='UPDATE' then
    if new.system_event is distinct from old.system_event or new.forwarded_from is distinct from old.forwarded_from then raise exception 'immutable_context' using errcode='42501'; end if;
    if old.system_event is not null then raise exception 'immutable_event' using errcode='42501'; end if;
    if new.content is distinct from old.content then
      if exists(select 1 from public.chat_polls where message_id=old.id) then raise exception 'immutable_poll' using errcode='42501'; end if;
      new.forwarded_from:=null;
    end if;
    return new;
  end if;
  if new.system_event is not null and pg_trigger_depth()<2 then raise exception 'forbidden_event' using errcode='42501'; end if;
  if new.forwarded_from is not null then
    if auth.uid() is null or not public.lumyn_mfa_allowed() or not public.lumyn_account_active() or not public.lumyn_session_active() then raise exception 'forbidden' using errcode='42501'; end if;
    select * into original from public.messages where id=(new.forwarded_from->>'messageId')::uuid;
    if not found or not public.is_conversation_member(original.conversation_id) or original.system_event is not null then raise exception 'invalid_source' using errcode='42501'; end if;
    clean:=original.content;
    for link in select m[1] from regexp_matches(original.content,'(https://[^\s]+/storage/v1/object/public/post-media/'||original.sender_id::text||'/[^\s]+)','g') m loop
      clean:=btrim(replace(clean,link,''));
    end loop;
    if new.content<>original.content and new.content<>clean then raise exception 'changed_forward' using errcode='22023'; end if;
    select * into author from public.profiles where id=original.sender_id;
    new.forwarded_from:=coalesce(original.forwarded_from,jsonb_build_object('userId',author.id,'username',author.username,'name',coalesce(nullif(author.display_name,''),author.username)));
  end if;
  return new;
end $$;
drop trigger if exists guard_chat_context on public.messages;
create trigger guard_chat_context before insert or update on public.messages for each row execute function public.guard_chat_context();

create or replace function public.chat_member_event() returns trigger language plpgsql security definer set search_path='' as $$
declare conv uuid; subject uuid; actor uuid:=auth.uid(); label text; kind text;
begin
  if tg_op='INSERT' then conv:=new.conversation_id; subject:=new.user_id; kind:='joined';
  else conv:=old.conversation_id; subject:=old.user_id; kind:=case when actor=subject then 'left' else 'removed' end; end if;
  if actor is null or not exists(select 1 from public.profiles where id=actor) or not exists(select 1 from public.conversations where id=conv and is_group) then return null; end if;
  select coalesce(nullif(display_name,''),username) into label from public.profiles where id=subject;
  if label is null then return null; end if;
  insert into public.messages(conversation_id,sender_id,content,system_event) values(conv,actor,label||case kind when 'joined' then ' приєднався до групи' when 'left' then ' вийшов із групи' else ' — вилучено з групи' end,jsonb_build_object('kind',kind,'userId',subject,'name',label,'actorId',actor));
  return null;
end $$;
drop trigger if exists chat_member_event on public.conversation_members;
create trigger chat_member_event after insert or delete on public.conversation_members for each row execute function public.chat_member_event();

create or replace function public.update_chat_group(p_conversation uuid,p_title text,p_description text,p_avatar text) returns void language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null or not public.lumyn_mfa_allowed() or not public.lumyn_account_active() or not public.lumyn_session_active() or not public.is_conversation_member(p_conversation) then raise exception 'forbidden' using errcode='42501'; end if;
  if nullif(btrim(p_title),'') is null or char_length(p_title)>80 or p_description is null or char_length(p_description)>1000 or (p_avatar is not null and (char_length(p_avatar)>1000 or p_avatar !~ '^https://[^/]+/storage/v1/object/public/avatars/' or position('/'||auth.uid()::text||'/' in p_avatar)=0)) then raise exception 'invalid_group' using errcode='22023'; end if;
  update public.conversations set title=btrim(p_title),description=p_description,avatar_url=p_avatar,updated_at=now() where id=p_conversation and is_group and created_by=auth.uid();
  if not found then raise exception 'forbidden' using errcode='42501'; end if;
end $$;
revoke all on function public.update_chat_group(uuid,text,text,text) from public,anon;
grant execute on function public.update_chat_group(uuid,text,text,text) to authenticated;

create schema if not exists lumyn_private;
revoke all on schema lumyn_private from public,anon,authenticated;
create table if not exists public.chat_polls(
  message_id uuid primary key references public.messages(id) on delete cascade,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  creator_id uuid not null references public.profiles(id) on delete cascade,
  question text not null check(char_length(question) between 1 and 300),
  options jsonb not null check(jsonb_typeof(options)='array' and jsonb_array_length(options) between 2 and 10),
  anonymous boolean not null,allow_change boolean not null,multiple boolean not null,
  closes_at timestamptz,closed_at timestamptz,updated_at timestamptz not null default now()
);
alter table public.chat_polls enable row level security;
revoke all on public.chat_polls from public,anon,authenticated;
grant select on public.chat_polls to authenticated;
grant all on public.chat_polls to service_role;
drop policy if exists polls_members on public.chat_polls;
create policy polls_members on public.chat_polls for select to authenticated using(public.is_conversation_member(conversation_id) and public.lumyn_mfa_allowed() and public.lumyn_account_active() and public.lumyn_session_active());
create table if not exists lumyn_private.chat_poll_votes(
  poll_id uuid not null references public.chat_polls(message_id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  choices integer[] not null,created_at timestamptz not null default now(),primary key(poll_id,user_id)
);
revoke all on lumyn_private.chat_poll_votes from public,anon,authenticated;

create or replace function public.create_chat_poll(p_id uuid,p_conversation uuid,p_question text,p_options jsonb,p_anonymous boolean,p_allow_change boolean,p_multiple boolean,p_closes_at timestamptz default null) returns uuid language plpgsql security definer set search_path='' as $$
declare option_text text; body text;
begin
  if not exists(select 1 from public.conversations where id=p_conversation and is_group) then raise exception 'group_required' using errcode='42501'; end if;
  if auth.uid() is null or not public.lumyn_mfa_allowed() or not public.lumyn_account_active() or not public.lumyn_session_active() or not public.is_conversation_member(p_conversation) then raise exception 'forbidden' using errcode='42501'; end if;
  if p_id is null or nullif(btrim(p_question),'') is null or char_length(p_question)>300 or p_options is null or jsonb_typeof(p_options)<>'array' or jsonb_array_length(p_options) not between 2 and 10 or p_anonymous is null or p_allow_change is null or p_multiple is null or (p_closes_at is not null and (p_closes_at<=now() or p_closes_at>now()+interval '90 days')) then raise exception 'invalid_poll' using errcode='22023'; end if;
  if exists(select 1 from jsonb_array_elements(p_options) o where jsonb_typeof(o)<>'string' or char_length(btrim(o#>>'{}')) not between 1 and 150) or (select count(distinct lower(btrim(o))) from jsonb_array_elements_text(p_options) o)<>jsonb_array_length(p_options) then raise exception 'invalid_options' using errcode='22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_id::text,0));
  if exists(select 1 from public.chat_polls where message_id=p_id and creator_id=auth.uid() and conversation_id=p_conversation) then return p_id; end if;
  body:=btrim(p_question);
  for option_text in select o from jsonb_array_elements_text(p_options) o loop body:=body||E'\n• '||btrim(option_text); end loop;
  insert into public.messages(id,conversation_id,sender_id,content) values(p_id,p_conversation,auth.uid(),body);
  insert into public.chat_polls(message_id,conversation_id,creator_id,question,options,anonymous,allow_change,multiple,closes_at) values(p_id,p_conversation,auth.uid(),btrim(p_question),p_options,p_anonymous,p_allow_change,p_multiple,p_closes_at);
  return p_id;
end $$;

create or replace function public.read_chat_poll(p_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare poll public.chat_polls; result jsonb;
begin
  if auth.uid() is null or not public.lumyn_mfa_allowed() or not public.lumyn_account_active() or not public.lumyn_session_active() then raise exception 'forbidden' using errcode='42501'; end if;
  select * into poll from public.chat_polls where message_id=p_id;
  if not found or not public.is_conversation_member(poll.conversation_id) then raise exception 'forbidden' using errcode='42501'; end if;
  select jsonb_agg(jsonb_build_object('text',o.value,'index',o.ordinality-1,'count',(select count(*) from lumyn_private.chat_poll_votes v where v.poll_id=p_id and (o.ordinality-1)::integer=any(v.choices)), 'voters',case when poll.anonymous then '[]'::jsonb else coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'username',p.username,'name',coalesce(nullif(p.display_name,''),p.username))) from lumyn_private.chat_poll_votes v join public.profiles p on p.id=v.user_id where v.poll_id=p_id and (o.ordinality-1)::integer=any(v.choices)),'[]'::jsonb) end) order by o.ordinality) into result from jsonb_array_elements_text(poll.options) with ordinality o;
  return to_jsonb(poll)||jsonb_build_object('options',result,'total',(select count(*) from lumyn_private.chat_poll_votes where poll_id=p_id),'mine',coalesce((select to_jsonb(choices) from lumyn_private.chat_poll_votes where poll_id=p_id and user_id=auth.uid()),'[]'::jsonb),'closed',poll.closed_at is not null or (poll.closes_at is not null and poll.closes_at<=now()));
end $$;

create or replace function public.vote_chat_poll(p_id uuid,p_choices integer[]) returns jsonb language plpgsql security definer set search_path='' as $$
declare poll public.chat_polls; choices integer[]; previous integer[];
begin
  if auth.uid() is null or not public.lumyn_mfa_allowed() or not public.lumyn_account_active() or not public.lumyn_session_active() then raise exception 'forbidden' using errcode='42501'; end if;
  select * into poll from public.chat_polls where message_id=p_id for update;
  if not found or not public.is_conversation_member(poll.conversation_id) then raise exception 'forbidden' using errcode='42501'; end if;
  if poll.closed_at is not null or poll.closes_at<=now() then raise exception 'poll_closed' using errcode='22023'; end if;
  if p_choices is null or cardinality(p_choices)>10 or exists(select 1 from unnest(p_choices) n where n is null or n<0 or n>=jsonb_array_length(poll.options)) then raise exception 'invalid_vote' using errcode='22023'; end if;
  select coalesce(array_agg(distinct n order by n),'{}') into choices from unnest(p_choices) n;
  if not poll.multiple and cardinality(choices)>1 then raise exception 'single_choice' using errcode='22023'; end if;
  select v.choices into previous from lumyn_private.chat_poll_votes v where v.poll_id=p_id and v.user_id=auth.uid();
  if previous is not null and not poll.allow_change and previous<>choices then raise exception 'vote_locked' using errcode='22023'; end if;
  if cardinality(choices)=0 then
    if previous is null then raise exception 'empty_vote' using errcode='22023'; end if;
    delete from lumyn_private.chat_poll_votes where poll_id=p_id and user_id=auth.uid();
  else
    insert into lumyn_private.chat_poll_votes(poll_id,user_id,choices) values(p_id,auth.uid(),choices) on conflict(poll_id,user_id) do update set choices=excluded.choices;
  end if;
  update public.chat_polls set updated_at=clock_timestamp() where message_id=p_id;
  return public.read_chat_poll(p_id);
end $$;

create or replace function public.close_chat_poll(p_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null or not public.lumyn_mfa_allowed() or not public.lumyn_account_active() or not public.lumyn_session_active() then raise exception 'forbidden' using errcode='42501'; end if;
  update public.chat_polls set closed_at=coalesce(closed_at,now()),updated_at=clock_timestamp() where message_id=p_id and creator_id=auth.uid() and public.is_conversation_member(conversation_id);
  if not found then raise exception 'forbidden' using errcode='42501'; end if;
  return public.read_chat_poll(p_id);
end $$;
revoke all on function public.create_chat_poll(uuid,uuid,text,jsonb,boolean,boolean,boolean,timestamptz),public.read_chat_poll(uuid),public.vote_chat_poll(uuid,integer[]),public.close_chat_poll(uuid) from public,anon;
grant execute on function public.create_chat_poll(uuid,uuid,text,jsonb,boolean,boolean,boolean,timestamptz),public.read_chat_poll(uuid),public.vote_chat_poll(uuid,integer[]),public.close_chat_poll(uuid) to authenticated;
do $$ begin
  if exists(select 1 from pg_publication where pubname='supabase_realtime') then
    if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and tablename='chat_polls') then alter publication supabase_realtime add table public.chat_polls; end if;
    if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and tablename='message_reactions') then alter publication supabase_realtime add table public.message_reactions; end if;
  end if;
end $$;
notify pgrst,'reload schema';
commit;

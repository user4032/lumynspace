begin;

do $$
begin
  if to_regprocedure('public.lumyn_mfa_allowed()') is null or to_regprocedure('public.lumyn_account_active()') is null or to_regprocedure('public.lumyn_session_active()') is null or to_regprocedure('public.is_conversation_member(uuid)') is null then
    raise exception 'chat_security_prerequisites_missing';
  end if;
end $$;


alter table public.conversations add column if not exists saved_for uuid references public.profiles(id) on delete cascade;
create unique index if not exists conversations_saved_for_unique on public.conversations(saved_for) where saved_for is not null;
alter table public.conversations drop constraint if exists conversations_saved_owner;
alter table public.conversations add constraint conversations_saved_owner check(saved_for is null or (saved_for=created_by and not is_group));

create or replace function public.guard_saved_conversation_member()
returns trigger language plpgsql security definer set search_path='' as $$
declare owner_id uuid;
begin
  select c.saved_for into owner_id from public.conversations c where c.id=new.conversation_id;
  if owner_id is not null and new.user_id<>owner_id then raise exception 'saved_conversation_is_private' using errcode='42501'; end if;
  return new;
end $$;
revoke all on function public.guard_saved_conversation_member() from public,anon,authenticated;
drop trigger if exists guard_saved_conversation_member on public.conversation_members;
create trigger guard_saved_conversation_member before insert or update on public.conversation_members for each row execute function public.guard_saved_conversation_member();

create or replace function public.get_saved_conversation()
returns uuid language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); conv uuid;
begin
  if me is null or not public.lumyn_mfa_allowed() or not public.lumyn_account_active() or not public.lumyn_session_active() then raise exception 'forbidden' using errcode='42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended('saved-conversation:'||me::text,0));
  select c.id into conv from public.conversations c where c.saved_for=me;
  if conv is null then
    insert into public.conversations(created_by,is_group,title,saved_for) values(me,false,'Збережене',me) returning id into conv;
  end if;
  insert into public.conversation_members(conversation_id,user_id) values(conv,me) on conflict do nothing;
  return conv;
end $$;
revoke all on function public.get_saved_conversation() from public,anon;
grant execute on function public.get_saved_conversation() to authenticated;

create unique index if not exists messages_conversation_id_id_unique on public.messages(conversation_id,id);
create table if not exists public.message_pins(
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  message_id uuid not null,
  pinned_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(conversation_id,message_id),
  foreign key(conversation_id,message_id) references public.messages(conversation_id,id) on delete cascade
);
alter table public.message_pins enable row level security;
revoke all on public.message_pins from public,anon,authenticated;
grant select on public.message_pins to authenticated;
grant select,insert,update,delete on public.message_pins to service_role;
drop policy if exists message_pins_members on public.message_pins;
create policy message_pins_members on public.message_pins for select to authenticated using(
  public.lumyn_mfa_allowed() and public.lumyn_account_active() and public.lumyn_session_active() and public.is_conversation_member(conversation_id)
);

create or replace function public.set_message_pin(p_message uuid,p_on boolean)
returns void language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); conv public.conversations;
begin
  if me is null or not public.lumyn_mfa_allowed() or not public.lumyn_account_active() or not public.lumyn_session_active() then raise exception 'forbidden' using errcode='42501'; end if;
  select c.* into conv from public.conversations c join public.messages m on m.conversation_id=c.id where m.id=p_message for update of c;
  if not found or not public.is_conversation_member(conv.id) or (conv.is_group and conv.created_by<>me) then raise exception 'forbidden' using errcode='42501'; end if;
  if p_on then
    if exists(select 1 from public.message_pins p where p.conversation_id=conv.id and p.message_id=p_message) then return; end if;
    if (select count(*) from public.message_pins p where p.conversation_id=conv.id)>=10 then raise exception 'pin_limit' using errcode='22023'; end if;
    insert into public.message_pins(conversation_id,message_id,pinned_by) values(conv.id,p_message,me);
  else
    delete from public.message_pins where conversation_id=conv.id and message_id=p_message;
  end if;
end $$;
revoke all on function public.set_message_pin(uuid,boolean) from public,anon;
grant execute on function public.set_message_pin(uuid,boolean) to authenticated;

notify pgrst,'reload schema';
commit;

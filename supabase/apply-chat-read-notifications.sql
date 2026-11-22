begin;
alter table public.notifications add column if not exists message_id uuid references public.messages(id) on delete cascade;
create index if not exists notifications_message_unread on public.notifications(recipient_id,conversation_id) where type='message' and read_at is null;

create or replace function public.on_message_insert()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  update public.conversations set updated_at=now() where id=new.conversation_id;
  update public.conversation_members set last_read_at=greatest(last_read_at,new.created_at) where conversation_id=new.conversation_id and user_id=new.sender_id;
  insert into public.notifications(recipient_id,actor_id,type,conversation_id,message_id)
  select m.user_id,new.sender_id,'message',new.conversation_id,new.id
  from public.conversation_members m where m.conversation_id=new.conversation_id and m.user_id<>new.sender_id;
  return null;
end $$;
revoke all on function public.on_message_insert() from public,anon,authenticated;

create or replace function public.acknowledge_chat_read(p_conversation uuid,p_message uuid default null)
returns void language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); at timestamptz; watermark timestamptz;
begin
  if me is null or not public.lumyn_mfa_allowed() or not public.lumyn_account_active() or not public.lumyn_session_active() or not public.is_conversation_member(p_conversation) then raise exception 'forbidden' using errcode='42501'; end if;
  perform 1 from public.conversations where id=p_conversation for update;
  if p_message is not null then
    select created_at into at from public.messages where id=p_message and conversation_id=p_conversation and sender_id<>me;
    if not found then raise exception 'message_unavailable' using errcode='42501'; end if;
    update public.conversation_members set last_read_at=greatest(last_read_at,at) where conversation_id=p_conversation and user_id=me;
  end if;
  select last_read_at into watermark from public.conversation_members where conversation_id=p_conversation and user_id=me;
  update public.notifications n set read_at=now()
  where n.recipient_id=me and n.conversation_id=p_conversation and n.type='message' and n.read_at is null and (
    (n.message_id is not null and exists(select 1 from public.messages m where m.id=n.message_id and m.conversation_id=p_conversation and m.created_at<=watermark))
    or (n.message_id is null and (n.created_at<=watermark or not exists(select 1 from public.messages m where m.conversation_id=p_conversation and m.sender_id<>me and m.created_at>watermark)))
  );
end $$;
revoke all on function public.acknowledge_chat_read(uuid,uuid) from public,anon;
grant execute on function public.acknowledge_chat_read(uuid,uuid) to authenticated;
notify pgrst,'reload schema';
commit;

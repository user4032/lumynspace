begin;

create or replace function public.conversation_list_summaries()
returns table(
  conversation_id uuid,
  last_read_at timestamptz,
  last_message_id uuid,
  last_sender_id uuid,
  last_content text,
  last_created_at timestamptz,
  last_reply_to uuid,
  last_edited_at timestamptz,
  last_attachments jsonb,
  unread_count bigint,
  peer_read_at timestamptz
)
language sql stable security invoker set search_path='' as $$
  select
    member.conversation_id,
    member.last_read_at,
    latest.id,
    latest.sender_id,
    latest.content,
    latest.created_at,
    latest.reply_to,
    latest.edited_at,
    latest.attachments,
    coalesce(unread.total, 0),
    peer_read.at
  from public.conversation_members member
  left join lateral (
    select message.id, message.sender_id, message.content, message.created_at,
      message.reply_to, message.edited_at, message.attachments
    from public.messages message
    where message.conversation_id=member.conversation_id
    order by message.created_at desc, message.id desc
    limit 1
  ) latest on true
  left join lateral (
    select count(*) as total
    from public.messages message
    where message.conversation_id=member.conversation_id
      and message.sender_id<>auth.uid()
      and message.created_at>member.last_read_at
  ) unread on true
  left join lateral (
    select max(message.created_at) as at
    from public.messages message
    where message.conversation_id=member.conversation_id
      and message.sender_id=auth.uid()
      and exists (
        select 1
        from public.conversation_members peer
        where peer.conversation_id=member.conversation_id
          and peer.user_id<>member.user_id
          and peer.last_read_at>peer.joined_at
          and peer.joined_at<=message.created_at
          and peer.last_read_at>=message.created_at
      )
  ) peer_read on true
  where member.user_id=auth.uid()
    and public.lumyn_mfa_allowed()
    and public.lumyn_account_active()
    and public.lumyn_session_active()
$$;

revoke all on function public.conversation_list_summaries() from public, anon;
grant execute on function public.conversation_list_summaries() to authenticated;

notify pgrst, 'reload schema';
commit;

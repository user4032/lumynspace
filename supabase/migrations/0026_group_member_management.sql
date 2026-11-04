
drop policy if exists conv_members_insert_by_creator on public.conversation_members;
create policy conv_members_insert_by_creator on public.conversation_members for insert to authenticated
  with check (
    exists (
      select 1 from public.conversations c
      where c.id = conversation_id
        and c.is_group
        and c.created_by = auth.uid()
        and public.is_conversation_member(c.id)
    )
  );

drop policy if exists conv_members_kick_by_creator on public.conversation_members;
create policy conv_members_kick_by_creator on public.conversation_members for delete to authenticated
  using (
    user_id <> auth.uid()
    and exists (
      select 1 from public.conversations c
      where c.id = conversation_id
        and c.is_group
        and c.created_by = auth.uid()
        and public.is_conversation_member(c.id)
    )
  );
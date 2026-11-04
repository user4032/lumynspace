-- Install access rules BEFORE deploying /api/media; activate private bucket AFTER deployment.
begin;
create or replace function public.can_access_post_media(p_name text)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((auth.uid() is null or (public.lumyn_mfa_allowed() and public.lumyn_account_active())) and (
    split_part(p_name, '/', 1) = auth.uid()::text
    or exists (
      select 1 from public.posts p cross join lateral jsonb_array_elements(coalesce(p.media, '[]'::jsonb)) m
      where p.author_id::text = split_part(p_name, '/', 1)
        and public.can_view_post(p.id)
        and m->>'type' in ('image', 'video')
        and (m->>'url' = '/api/media/post-media/' || p_name
          or split_part(split_part(m->>'url', '/storage/v1/object/public/post-media/', 2), '?', 1) = p_name)
    ) or exists (
      select 1 from public.messages msg join public.conversation_members cm on cm.conversation_id=msg.conversation_id
      cross join lateral regexp_split_to_table(msg.content, '[[:space:]<>()[\]"'']+') token
      where cm.user_id=auth.uid() and msg.sender_id::text=split_part(p_name,'/',1)
        and (split_part(token,'?',1)='/api/media/post-media/'||p_name or split_part(split_part(token,'/storage/v1/object/public/post-media/',2),'?',1)=p_name)
    )
  ), false)
$$;
revoke all on function public.can_access_post_media(text) from public;
grant execute on function public.can_access_post_media(text) to anon, authenticated;
drop policy if exists post_media_authorized_read on storage.objects;
create policy post_media_authorized_read on storage.objects for select to anon, authenticated
  using (bucket_id = 'post-media' and public.can_access_post_media(name));
-- Restrictive policy also constrains older permissive read policies.
drop policy if exists post_media_audience on storage.objects;
create policy post_media_audience on storage.objects as restrictive for select to anon, authenticated
  using (bucket_id <> 'post-media' or public.can_access_post_media(name));

-- Called manually only after all deployed clients render the protected /api/media URL.
-- Not executable through the public Data API.
create or replace function lumyn_private.activate_private_post_media()
returns void language plpgsql security definer set search_path = '' as $$
begin
  update storage.buckets set public = false where id = 'post-media';
  if not found then raise exception 'post-media bucket missing'; end if;
end $$;
revoke all on function lumyn_private.activate_private_post_media() from public, anon, authenticated, service_role;
commit;

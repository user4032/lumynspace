begin;

update storage.buckets
set allowed_mime_types = array(
  select distinct mime
  from unnest(coalesce(allowed_mime_types, '{}'::text[]) ||
    array['audio/mpeg','audio/mp4','audio/aac','audio/wav','audio/ogg']) as mime
)
where id = 'post-media';

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('profile-audio', 'profile-audio', false, 10485760,
  array['audio/mpeg','audio/mp4','audio/aac','audio/wav','audio/ogg','image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create or replace function public.can_access_profile_audio(p_name text)
returns boolean language sql stable security definer set search_path='' as $$
  select coalesce(
    (auth.uid() is null or (public.lumyn_mfa_allowed() and public.lumyn_account_active() and public.lumyn_session_active()))
    and (
      split_part(p_name,'/',1) = auth.uid()::text
      or exists (
        select 1 from public.profiles p
        where p.id::text = split_part(p_name,'/',1)
          and not public.is_blocked_between(p.id,auth.uid())
          and (not p.is_private or public.is_accepted_follower(auth.uid(),p.id))
          and p_name in (p.widgets#>>'{profile_track,path}',p.widgets#>>'{profile_track,cover}')
      )
    ), false)
$$;
revoke all on function public.can_access_profile_audio(text) from public;
grant execute on function public.can_access_profile_audio(text) to anon,authenticated;

drop policy if exists profile_audio_read on storage.objects;
create policy profile_audio_read on storage.objects for select to anon,authenticated
  using (bucket_id='profile-audio' and public.can_access_profile_audio(name));
drop policy if exists profile_audio_visibility on storage.objects;
create policy profile_audio_visibility on storage.objects as restrictive for select to anon,authenticated
  using (bucket_id<>'profile-audio' or public.can_access_profile_audio(name));
drop policy if exists profile_audio_insert on storage.objects;
create policy profile_audio_insert on storage.objects for insert to authenticated with check (
  bucket_id='profile-audio' and split_part(name,'/',1)=auth.uid()::text
  and public.lumyn_mfa_allowed() and public.lumyn_account_active() and public.lumyn_session_active()
);
drop policy if exists profile_audio_delete on storage.objects;
create policy profile_audio_delete on storage.objects for delete to authenticated using (
  bucket_id='profile-audio' and split_part(name,'/',1)=auth.uid()::text
  and public.lumyn_mfa_allowed() and public.lumyn_account_active() and public.lumyn_session_active()
);

create or replace function public.can_access_post_media(p_name text)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((auth.uid() is null or (public.lumyn_mfa_allowed() and public.lumyn_account_active())) and (
    split_part(p_name, '/', 1) = auth.uid()::text
    or exists (
      select 1 from public.posts p cross join lateral jsonb_array_elements(coalesce(p.media, '[]'::jsonb)) m
      where p.author_id::text = split_part(p_name, '/', 1)
        and public.can_view_post(p.id)
        and m->>'type' in ('image', 'video', 'audio')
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

create or replace function lumyn_private.publication_media(p_url text,p_author uuid)
returns text language plpgsql security definer set search_path='' as $$
declare path text; mime text;
begin
  path:=case when p_url like '/api/media/post-media/%' then substring(p_url from 23) else (regexp_match(p_url,'^https://[^/[:space:]]+/storage/v1/object/public/post-media/([A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+)$'))[1] end;
  if path is null or split_part(path,'/',1)<>p_author::text or path like '%..%' then raise exception 'media_unavailable' using errcode='42501'; end if;
  select metadata->>'mimetype' into mime from storage.objects where bucket_id='post-media' and name=path;
  if mime is null or (mime not like 'image/%' and mime not like 'video/%' and mime not in ('audio/mpeg','audio/mp4','audio/aac','audio/wav','audio/ogg')) then raise exception 'media_unavailable' using errcode='42501'; end if;
  return mime;
end $$;

create or replace function lumyn_private.publish_publication(p_id uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare item public.publication_drafts; v jsonb; media jsonb:='[]'::jsonb; options jsonb; path text; mime text; circle uuid; prior public.posts; created uuid;
begin
  select * into item from public.publication_drafts where id=p_id for update;
  if not found or item.author_id is distinct from auth.uid() then raise exception 'forbidden' using errcode='42501'; end if;
  if item.status='published' then return item.post_id; end if;
  if not public.lumyn_mfa_allowed() or not public.lumyn_account_active() or not exists(select 1 from public.profiles where id=item.author_id and onboarded_at is not null) then raise exception 'permission_changed' using errcode='42501'; end if;
  v:=item.value;
  if not coalesce(lumyn_private.valid_publication_value(v),false) then raise exception 'invalid_draft' using errcode='22023'; end if;
  if length(v->>'text')>(case when v->'image'<>'null'::jsonb or v->'code'<>'null'::jsonb or v->'poll'<>'null'::jsonb then 500 else 2000 end) then raise exception 'invalid_draft' using errcode='22023'; end if;
  if v->>'audience'='circle' then
    circle:=(v->>'circleId')::uuid;
    if circle is null or not exists(select 1 from public.circles where id=circle and owner_id=item.author_id) then raise exception 'permission_changed' using errcode='42501'; end if;
  end if;
  if v->'image'<>'null'::jsonb then
    mime:=lumyn_private.publication_media(v->>'image',item.author_id);
    media:=media||jsonb_build_array(jsonb_strip_nulls(jsonb_build_object('type',case when mime like 'audio/%' then 'audio' when mime like 'video/%' then 'video' else 'image' end,'url',v->>'image','mime',case when mime like 'video/%' or mime like 'audio/%' then mime end,'name',case when mime like 'audio/%' then left(v#>>'{imageMeta,name}',100) end,'width',case when mime not like 'audio/%' then v#>'{imageMeta,width}' end,'height',case when mime not like 'audio/%' then v#>'{imageMeta,height}' end)));
  end if;
  if length(trim(coalesce(v#>>'{code,code}','')))>0 then media:=media||jsonb_build_array(jsonb_build_object('type','code','lang',v#>>'{code,lang}','code',v#>>'{code,code}')); end if;
  if v->'poll'<>'null'::jsonb then
    select coalesce(jsonb_agg(trim(p#>>'{}') order by ord),'[]'::jsonb) into options from jsonb_array_elements(v->'poll') with ordinality a(p,ord) where length(trim(p#>>'{}'))>0;
    if jsonb_array_length(options)<2 then raise exception 'invalid_poll' using errcode='22023'; end if;
    media:=media||jsonb_build_array(jsonb_build_object('type','poll','options',options));
  end if;
  if trim(v->>'text')='' and jsonb_array_length(media)=0 then raise exception 'empty_post' using errcode='22023'; end if;
  insert into public.posts(id,author_id,content,media,mode,audience,circle_id)
  values(item.id,item.author_id,trim(v->>'text'),media,(v->>'mode')::public.post_mode,(v->>'audience')::public.post_audience,circle)
  on conflict(id) do nothing returning id into created;
  if created is null then
    select * into prior from public.posts where id=item.id;
    if prior.author_id is distinct from item.author_id or prior.content is distinct from trim(v->>'text') or prior.media is distinct from media or prior.mode::text is distinct from v->>'mode' or prior.audience::text is distinct from v->>'audience' or prior.circle_id is distinct from circle or prior.community_id is not null or prior.reply_to is not null or prior.repost_of is not null then raise exception 'publication_conflict' using errcode='23505'; end if;
  end if;
  update public.publication_drafts set status='published',post_id=item.id,error_code=null,revision=revision+1,updated_at=now(),retry_at=null where id=item.id;
  return item.id;
end $$;

commit;

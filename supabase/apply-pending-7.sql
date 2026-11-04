

alter table public.posts add column if not exists edited_at timestamptz;

revoke update on public.posts from anon, authenticated;
grant update (content, media, edited_at) on public.posts to authenticated;

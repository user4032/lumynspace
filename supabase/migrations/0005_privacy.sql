alter table public.profiles
  add column if not exists hide_following boolean not null default false;

grant update (hide_following) on public.profiles to authenticated;

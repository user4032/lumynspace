-- Офіційні оновлення: публічні статті та спільні чернетки адміністраторів.
create table if not exists public.updates (
  id uuid primary key default gen_random_uuid(),
  author_id uuid default auth.uid() references public.profiles(id) on delete set null,
  title text not null check (char_length(btrim(title)) between 1 and 160),
  summary text not null default '' check (char_length(summary) <= 400),
  content text not null default '' check (char_length(content) <= 50000),
  category text not null default 'improvement' check (category in ('feature', 'improvement', 'fix', 'announcement')),
  status text not null default 'draft' check (status in ('draft', 'published')),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status <> 'published' or (published_at is not null and char_length(btrim(content)) > 0))
);

create index if not exists updates_published_idx on public.updates(published_at desc, id desc) where status = 'published';
create index if not exists updates_edited_idx on public.updates(updated_at desc, id desc);

-- Час публікації та редагування встановлює БД, а не браузер.
create or replace function public.updates_set_timestamps()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := clock_timestamp();
  if new.status = 'published' then
    if tg_op = 'INSERT' then
      new.published_at := now();
    elsif old.published_at is null then
      new.published_at := now();
    else
      new.published_at := old.published_at;
    end if;
  end if;
  return new;
end;
$$;
revoke all on function public.updates_set_timestamps() from public, anon, authenticated;
drop trigger if exists updates_timestamps on public.updates;
create trigger updates_timestamps before insert or update on public.updates
for each row execute function public.updates_set_timestamps();

alter table public.updates enable row level security;
drop policy if exists updates_read on public.updates;
create policy updates_read on public.updates for select to anon, authenticated
using (status = 'published' or public.is_admin());
drop policy if exists updates_create on public.updates;
create policy updates_create on public.updates for insert to authenticated
with check (public.is_admin() and author_id = auth.uid());
drop policy if exists updates_edit on public.updates;
create policy updates_edit on public.updates for update to authenticated
using (public.is_admin()) with check (public.is_admin());
drop policy if exists updates_delete on public.updates;
create policy updates_delete on public.updates for delete to authenticated using (public.is_admin());

revoke all on public.updates from anon, authenticated;
grant select on public.updates to anon, authenticated;
grant insert (title, summary, content, category, status) on public.updates to authenticated;
grant update (title, summary, content, category, status) on public.updates to authenticated;
grant delete on public.updates to authenticated;

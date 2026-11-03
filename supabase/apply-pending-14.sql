-- apply-pending-14.sql: Supabase → SQL Editor → Run (= міграція 0028, ідемпотентно).
-- Груповані сповіщення про світло + стрік активності.
-- 1) лічильник згрупованих подій
alter table public.notifications add column if not exists agg_count integer not null default 1;

-- 2) світло групується в один рядок: «X та ще N людей дали світло…»
create or replace function public.notify_on_light()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  author uuid;
  last_id uuid;
  last_actor uuid;
begin
  select author_id into author from public.posts where id = new.post_id;
  if author is null or author = new.user_id then return null; end if;

  select id, actor_id into last_id, last_actor
    from public.notifications
   where type = 'light'::public.notification_type and recipient_id = author and post_id = new.post_id
   order by created_at desc limit 1;

  if last_id is null then
    insert into public.notifications (recipient_id, actor_id, type, post_id)
    values (author, new.user_id, 'light'::public.notification_type, new.post_id);
  elsif last_actor <> new.user_id then
    -- нова людина → піднімаємо рядок наверх, оновлюємо «останнього» і лічильник
    update public.notifications
       set agg_count = agg_count + 1, actor_id = new.user_id, created_at = now(), read_at = null
     where id = last_id;
  end if;
  -- той самий актор повторно → не спамимо
  return null;
end $$;

drop trigger if exists lights_notify on public.lights;
create trigger lights_notify after insert on public.lights
  for each row execute function public.notify_on_light();

-- 3) стрік: днів поспіль із постом або світлом (закінчується сьогодні/вчора)
create or replace function public.activity_streak()
returns integer language sql stable security definer set search_path = ''
as $$
  with days as (
    select date_trunc('day', created_at)::date as d from public.posts where author_id = auth.uid()
    union
    select date_trunc('day', created_at)::date from public.lights where user_id = auth.uid()
  ), grp as (
    select d, row_number() over (order by d desc) as rn from days
  ), anchor as (
    -- стрик живий, якщо активність була сьогодні або вчора
    select case when exists (select 1 from grp where d = current_date)
                then current_date else current_date - 1 end as a
  )
  select coalesce(count(*)::int, 0) from grp, anchor
   where d = anchor.a - (rn - 1)::int
$$;

grant execute on function public.activity_streak() to authenticated;

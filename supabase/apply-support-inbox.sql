begin;

create table if not exists public.support_tickets (
  id uuid primary key,
  fingerprint text not null check (fingerprint ~ '^[a-f0-9]{64}$'),
  email text not null check (length(email) between 3 and 254),
  name text not null default '' check (length(name) <= 100),
  subject text not null check (length(subject) between 3 and 120),
  message text not null check (length(message) between 10 and 5000),
  attachments jsonb not null default '[]'::jsonb check (jsonb_typeof(attachments) = 'array' and jsonb_array_length(attachments) <= 5),
  ready boolean not null default false,
  status text not null default 'open' check (status in ('open', 'replied', 'closed')),
  created_at timestamptz not null default now(),
  last_reply_at timestamptz
);

create index if not exists support_tickets_inbox on public.support_tickets (created_at desc, id desc) where ready;

create table if not exists public.support_replies (
  id uuid primary key,
  ticket_id uuid not null references public.support_tickets(id) on delete cascade,
  admin_id uuid references public.profiles(id) on delete set null,
  message text not null check (length(message) between 2 and 10000),
  mail_payload jsonb not null check (jsonb_typeof(mail_payload) = 'object' and octet_length(mail_payload::text) < 200000),
  state text not null default 'pending' check (state in ('pending', 'sent')),
  provider_id text,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);

create index if not exists support_replies_thread on public.support_replies(ticket_id, created_at);
create unique index if not exists support_reply_pending on public.support_replies(ticket_id) where state = 'pending';

alter table public.support_tickets enable row level security;
alter table public.support_replies enable row level security;
revoke all on public.support_tickets, public.support_replies from public, anon, authenticated;
grant select on public.support_tickets, public.support_replies to authenticated;
grant update(status) on public.support_tickets to authenticated;
grant all on public.support_tickets, public.support_replies to service_role;

drop policy if exists support_tickets_admin_read on public.support_tickets;
create policy support_tickets_admin_read on public.support_tickets for select to authenticated using ((select public.is_admin()) and ready);
drop policy if exists support_tickets_admin_status on public.support_tickets;
create policy support_tickets_admin_status on public.support_tickets for update to authenticated using ((select public.is_admin()) and ready) with check ((select public.is_admin()) and ready);
drop policy if exists support_replies_admin_read on public.support_replies;
create policy support_replies_admin_read on public.support_replies for select to authenticated using ((select public.is_admin()));

insert into storage.buckets(id, name, public, file_size_limit)
values ('support-media', 'support-media', false, 8388608)
on conflict(id) do update set public = false, file_size_limit = excluded.file_size_limit;

drop policy if exists support_media_server_only on storage.objects;
create policy support_media_server_only on storage.objects as restrictive for all to anon, authenticated
using (bucket_id <> 'support-media') with check (bucket_id <> 'support-media');

notify pgrst, 'reload schema';
commit;

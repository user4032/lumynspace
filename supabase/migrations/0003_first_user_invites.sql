
create or replace function public.invite_only()
returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.invites) $$;

create or replace function public.invite_required()
returns boolean
language sql stable security definer set search_path = ''
as $$ select public.invite_only() $$;

revoke execute on function public.invite_required() from public, anon;
grant  execute on function public.invite_required() to authenticated;

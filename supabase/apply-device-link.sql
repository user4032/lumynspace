begin;

create table if not exists lumyn_private.device_links (
  id uuid primary key,
  secret_hash text not null check (secret_hash ~ '^[0-9a-f]{64}$'),
  ip_hash text not null check (ip_hash ~ '^[0-9a-f]{64}$'),
  device text not null check (length(device) between 1 and 160),
  code text not null check (code ~ '^[0-9]{4}$'),
  status text not null default 'pending' check (status in ('pending','approved','rejected','issuing','issued','completed')),
  approved_by uuid references auth.users(id) on delete cascade,
  approved_session uuid,
  lease uuid,
  lease_until timestamptz,
  token_hash text,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '3 minutes'
);
create index if not exists device_links_ip_created on lumyn_private.device_links(ip_hash,created_at);
alter table lumyn_private.device_links enable row level security;
revoke all on lumyn_private.device_links from public,anon,authenticated,service_role;

create or replace function public.device_link_service(
  p_action text, p_id uuid, p_secret_hash text default '', p_device text default '',
  p_ip_hash text default '', p_code text default '', p_lease uuid default null, p_token text default ''
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare r lumyn_private.device_links%rowtype;
begin
  if coalesce(auth.jwt()->>'role','') <> 'service_role' then raise exception 'forbidden' using errcode='42501'; end if;
  if p_action = 'start' then
    if p_secret_hash !~ '^[0-9a-f]{64}$' or p_ip_hash !~ '^[0-9a-f]{64}$' or p_code !~ '^[0-9]{4}$' then raise exception 'invalid_request'; end if;
    perform pg_advisory_xact_lock(hashtextextended(p_ip_hash,0));
    delete from lumyn_private.device_links where created_at < now() - interval '1 day';
    if (select count(*) from lumyn_private.device_links where ip_hash=p_ip_hash and created_at > now()-interval '10 minutes') >= 8 then
      raise exception 'rate_limited';
    end if;
    insert into lumyn_private.device_links(id,secret_hash,ip_hash,device,code)
      values(p_id,p_secret_hash,p_ip_hash,left(p_device,160),p_code) returning * into r;
    return jsonb_build_object('status',r.status,'expires_at',r.expires_at);
  end if;
  select * into r from lumyn_private.device_links where id=p_id and secret_hash=p_secret_hash for update;
  if not found then return jsonb_build_object('status','expired'); end if;
  if r.expires_at <= now() then
    update lumyn_private.device_links set token_hash=null where id=r.id;
    return jsonb_build_object('status','expired');
  end if;
  if p_action='complete' then
    if r.status='issued' then update lumyn_private.device_links set status='completed',token_hash=null where id=r.id; end if;
    return jsonb_build_object('status','completed');
  end if;
  if p_action='cancel' then
    update lumyn_private.device_links set status='rejected',token_hash=null where id=r.id;
    return jsonb_build_object('status','rejected');
  end if;
  if r.status in ('approved','issuing','issued') and (
    not exists(select 1 from auth.sessions s where s.id=r.approved_session and s.user_id=r.approved_by
      and (nullif(to_jsonb(s)->>'not_after','') is null or (to_jsonb(s)->>'not_after')::timestamptz>now()))
    or exists(select 1 from lumyn_private.revoked_sessions s where s.session_id=r.approved_session)
    or exists(select 1 from lumyn_private.account_deletion_jobs j where j.user_id=r.approved_by)
  ) then
    update lumyn_private.device_links set status='rejected',token_hash=null where id=r.id;
    return jsonb_build_object('status','rejected');
  end if;
  if p_action='issue' then
    if r.status<>'issuing' or r.lease is distinct from p_lease or r.lease_until<=now() or length(p_token) not between 20 and 512 or p_token !~ '^[A-Za-z0-9_-]+$' then
      return jsonb_build_object('status','pending');
    end if;
    update lumyn_private.device_links set status='issued',token_hash=p_token where id=r.id;
    return jsonb_build_object('status','issued','token_hash',p_token);
  end if;
  if p_action<>'poll' then raise exception 'invalid_request'; end if;
  if r.status='issued' then return jsonb_build_object('status','issued','token_hash',r.token_hash); end if;
  if r.status='approved' or (r.status='issuing' and r.lease_until<=now()) then
    if p_lease is null then raise exception 'invalid_request'; end if;
    update lumyn_private.device_links set status='issuing',lease=p_lease,lease_until=now()+interval '30 seconds' where id=r.id;
    return jsonb_build_object('status','issuing','user_id',r.approved_by,'lease',p_lease);
  end if;
  return jsonb_build_object('status',case when r.status='issuing' then 'pending' else r.status end);
end $$;
revoke all on function public.device_link_service(text,uuid,text,text,text,text,uuid,text) from public,anon,authenticated;
grant execute on function public.device_link_service(text,uuid,text,text,text,text,uuid,text) to service_role;

create or replace function public.my_device_link(p_action text,p_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r lumyn_private.device_links%rowtype;
begin
  if auth.uid() is null or not public.lumyn_session_active() or not public.lumyn_mfa_allowed() or not public.lumyn_account_active() then
    raise exception 'forbidden' using errcode='42501';
  end if;
  if p_action not in ('inspect','approve','reject') then raise exception 'invalid_request'; end if;
  select * into r from lumyn_private.device_links where id=p_id for update;
  if not found or r.expires_at<=now() then return jsonb_build_object('status','expired'); end if;
  if p_action<>'inspect' and r.status='pending' then
    perform lumyn_private.consume_write_limit('device_link',20);
    update lumyn_private.device_links set status=case when p_action='approve' then 'approved' else 'rejected' end,
      approved_by=auth.uid(),approved_session=(auth.jwt()->>'session_id')::uuid where id=r.id returning * into r;
  end if;
  return jsonb_build_object('status',r.status,'device',r.device,'code',r.code,'created_at',r.created_at,'expires_at',r.expires_at);
end $$;
revoke all on function public.my_device_link(text,uuid) from public,anon;
grant execute on function public.my_device_link(text,uuid) to authenticated;

commit;

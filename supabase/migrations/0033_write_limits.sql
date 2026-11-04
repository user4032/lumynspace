begin;
create table if not exists lumyn_private.write_limits (
  user_id uuid not null, action text not null, window_start timestamptz not null,
  hits integer not null, primary key(user_id,action,window_start)
);
revoke all on lumyn_private.write_limits from public,anon,authenticated,service_role;

create or replace function lumyn_private.consume_write_limit(p_action text,p_limit integer)
returns void language plpgsql security definer set search_path='' as $$
declare counter_hits integer;
begin
  if auth.uid() is null or coalesce(auth.jwt()->>'role','')='service_role' then return; end if;
  insert into lumyn_private.write_limits as limits(user_id,action,window_start,hits)
    values(auth.uid(),p_action,date_trunc('minute',now()),1)
    on conflict(user_id,action,window_start) do update set hits=limits.hits+1 returning limits.hits into counter_hits;
  if counter_hits>p_limit then raise exception 'rate_limit_exceeded' using errcode='P0001',hint='Спробуйте знову за хвилину'; end if;
  -- Bounded opportunistic cleanup; no dependency on pg_cron.
  delete from lumyn_private.write_limits where ctid in (select ctid from lumyn_private.write_limits where window_start<now()-interval '1 day' limit 100);
end $$;
revoke all on function lumyn_private.consume_write_limit(text,integer) from public,anon,authenticated,service_role;

create or replace function public.lumyn_request_guard()
returns void language plpgsql security definer set search_path='' as $$
declare path text:=trim(leading '/' from coalesce(current_setting('request.path',true),'')); method text:=coalesce(current_setting('request.method',true),'GET');
begin
  if auth.uid() is null or coalesce(auth.jwt()->>'role','')='service_role' then return; end if;
  if not public.lumyn_mfa_allowed() then raise exception 'mfa_required' using errcode='42501'; end if;
  if not public.lumyn_account_active() and path not in ('rpc/account_deletion_status','rpc/request_account_deletion') then
    raise exception 'account_deletion_pending' using errcode='42501';
  end if;
  -- STABLE/IMMUTABLE RPCs run READ ONLY even when invoked with POST.
  -- Authorization still runs above; counters apply only to writable transactions.
  if method in ('POST','PUT','PATCH','DELETE') and current_setting('transaction_read_only') = 'off' then
    perform lumyn_private.consume_write_limit('api_writes',600);
  end if;
end $$;

-- Count rows, including inserts performed inside definer RPCs and bulk requests.
create or replace function lumyn_private.limit_content_writes()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  perform lumyn_private.consume_write_limit(tg_table_name,case tg_table_name when 'posts' then 30 when 'messages' then 120 else 180 end);
  return new;
end $$;
revoke all on function lumyn_private.limit_content_writes() from public,anon,authenticated,service_role;
do $$ declare item text; begin
  foreach item in array array['posts','messages','lights'] loop
    if to_regclass('public.'||item) is not null then
      execute format('drop trigger if exists lumyn_content_limit on public.%I',item);
      execute format('create trigger lumyn_content_limit before insert on public.%I for each row execute function lumyn_private.limit_content_writes()',item);
    end if;
  end loop;
end $$;

create or replace function lumyn_private.limit_uploads()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is not null and coalesce(auth.jwt()->>'role','')<>'service_role' then
    if not public.lumyn_mfa_allowed() or not public.lumyn_account_active() then raise exception 'forbidden' using errcode='42501'; end if;
    perform lumyn_private.consume_write_limit('uploads',30);
  end if;
  return new;
end $$;
revoke all on function lumyn_private.limit_uploads() from public,anon,authenticated,service_role;
drop trigger if exists lumyn_upload_limit on storage.objects;
create trigger lumyn_upload_limit before insert on storage.objects for each row execute function lumyn_private.limit_uploads();
notify pgrst,'reload config';
commit;

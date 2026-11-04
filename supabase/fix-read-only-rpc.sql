-- Fix HTTP 405 / SQLSTATE 25006 for read-only feed RPCs.
begin;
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
notify pgrst, 'reload schema';
commit;

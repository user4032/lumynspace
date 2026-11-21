begin;
do $$
declare item record; target_role text; target_oid oid;
begin
  if to_regclass('lumyn_private.staging_migrations') is null then raise exception 'staging_marker_required'; end if;
  if exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r' and not c.relrowsecurity) then raise exception 'staging_rls_required'; end if;
  grant usage on schema public to anon,authenticated,service_role;
  grant select on all tables in schema public to anon,authenticated;
  grant select,insert,update,delete on all tables in schema public to service_role;
  grant usage,select on all sequences in schema public to authenticated,service_role;
  foreach target_role in array array['anon','authenticated'] loop
    target_oid := target_role::regrole::oid;
    for item in select distinct c.relname,p.polcmd from pg_policy p join pg_class c on c.oid=p.polrelid join pg_namespace n on n.oid=c.relnamespace
      where n.nspname='public' and c.relkind='r' and p.polpermissive and p.polroles && array[0::oid,target_oid]
    loop
      if target_role='authenticated' and item.polcmd in ('a','*') then execute format('grant insert on public.%I to authenticated',item.relname); end if;
      if target_role='authenticated' and item.polcmd in ('d','*') then execute format('grant delete on public.%I to authenticated',item.relname); end if;
    end loop;
  end loop;
  for item in select c.relname,c.reloptions from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='v'
  loop
    if not coalesce('security_invoker=true'=any(item.reloptions),false) then raise exception 'staging_invoker_view_required'; end if;
    execute format('grant select on public.%I to anon,authenticated,service_role',item.relname);
  end loop;
end $$;
notify pgrst,'reload schema';
commit;

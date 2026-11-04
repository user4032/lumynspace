-- Recovery metadata only. This is NOT a backup of database rows, Auth users or Storage bytes.
create schema if not exists lumyn_private;
revoke all on schema lumyn_private from public,anon,authenticated;
create table if not exists lumyn_private.schema_restore_points (
  label text primary key, captured_at timestamptz not null default now(), state jsonb not null
);
revoke all on lumyn_private.schema_restore_points from public,anon,authenticated,service_role;
insert into lumyn_private.schema_restore_points(label,state)
select 'hardening-0030-0033-v1',jsonb_build_object(
  'functions',(select coalesce(jsonb_agg(pg_get_functiondef(p.oid)),'[]'::jsonb) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('is_admin','delete_my_account')),
  'policies',(select coalesce(jsonb_agg(to_jsonb(p)),'[]'::jsonb) from pg_policies p where schemaname in ('public','storage')),
  'authenticator_config',(select to_jsonb(rolconfig) from pg_roles where rolname='authenticator'),
  'bucket_public',(select to_jsonb(public) from storage.buckets where id='post-media')
) on conflict(label) do nothing;

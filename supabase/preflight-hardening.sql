-- Read-only inventory. Save the result before applying apply-hardening.sql.
select current_database() as database, current_user as operator;
select rolname,rolconfig from pg_roles where rolname='authenticator';
select id,public,file_size_limit,allowed_mime_types from storage.buckets;
select n.nspname,c.relname,c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace
where n.nspname='public' and c.relkind='r' order by c.relname;
select proname,pg_get_function_identity_arguments(p.oid) as arguments from pg_proc p join pg_namespace n on n.oid=p.pronamespace
where n.nspname='public' and proname in ('is_admin','can_view_post','delete_my_account');
select count(*) as verified_factors from auth.mfa_factors where status='verified';

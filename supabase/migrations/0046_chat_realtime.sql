-- Deliver committed messages and read cursors through existing member RLS policies.
do $$
declare
  relation_name text;
begin
  foreach relation_name in array array['messages', 'conversation_members'] loop
    if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
       and not exists (select 1 from pg_publication_tables
         where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = relation_name) then
      execute format('alter publication supabase_realtime add table public.%I', relation_name);
    end if;
  end loop;
end $$;

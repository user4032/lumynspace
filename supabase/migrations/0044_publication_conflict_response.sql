begin;
do $$
declare target regprocedure;
begin
  foreach target in array array[
    'lumyn_private.store_publication(uuid,integer,jsonb,timestamptz,text)'::regprocedure,
    'public.change_publication_draft(uuid,integer,text)'::regprocedure
  ] loop
    execute replace(pg_get_functiondef(target), 'errcode=''40001''', 'errcode=''22023''');
  end loop;
end $$;
notify pgrst,'reload schema';
commit;

-- STEP 1 of 2. This only shows what is in the project. It changes nothing, so you can run it as often as you like.
-- Look through the list: everything in it will be deleted by step 2. Remember the number in the ACCOUNTS row.
select what, name, detail, created_at from (
  select 1 as part, 'ACCOUNTS' as what, count(*)::text as name, 'type this number into step 2' as detail, null::timestamptz as created_at from auth.users
  union all select 2, 'SOCIETIES', count(*)::text, 'all will be deleted', null from public.societies
  union all select 3, 'PHOTOS', count(*)::text, 'delete these in Storage, not here', null from storage.objects where bucket_id = 'proofs'
  union all select 4, 'society', s.name, coalesce(s.city || ', ', '') || (select count(*) from public.members m where m.society_id = s.id) || ' people listed, '
    || (select count(*) from public.ledger_entries l where l.society_id = s.id) || ' money records', s.created_at from public.societies s
  union all select 5, 'account', coalesce(u.email::text, 'no email'), '', u.created_at from auth.users u
) x order by part, created_at;

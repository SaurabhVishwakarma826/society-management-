-- STEP 2 of 2. DELETES ALL SOCIETIES, MEMBERS, MONEY RECORDS AND ACCOUNTS. THIS CANNOT BE UNDONE.
-- Only for clearing test data before real members join. Never run it after that.
-- It runs as one step: if anything fails, nothing is deleted. The tables, rules and functions stay.
-- Uploaded photos are not touched: delete those in Supabase under Storage > proofs.

begin;

do $$
declare
  accounts_you_saw constant int := -1;  -- <<< CHANGE -1 to the number in the ACCOUNTS row of step 1
  accounts_now int := (select count(*) from auth.users);
begin
  if accounts_you_saw <> accounts_now then
    raise exception 'Nothing was deleted. You typed %, but there are % accounts now. Run step 1 again, check the list, and type its ACCOUNTS number.',
      accounts_you_saw, accounts_now;
  end if;
end $$;

-- Money records are normally protected from everyone. Lift that for this one step only.
alter table public.ledger_entries disable trigger no_truncate;
alter table public.month_checks disable trigger no_truncate;
alter table public.audit_log disable trigger no_truncate;

truncate
  public.profiles, public.societies, public.flats, public.members, public.member_phones, public.invites, public.join_requests,
  public.events, public.public_events, public.event_guests, public.collections, public.charges, public.ledger_entries,
  public.expense_requests, public.month_checks, public.notices, public.notifications, public.audit_log,
  private.tries, private.seat_history, private.blocks;

alter table public.ledger_entries enable trigger no_truncate;
alter table public.month_checks enable trigger no_truncate;
alter table public.audit_log enable trigger no_truncate;

delete from auth.users;

commit;

-- What is left. The first two should be 0. If photos are left, delete them under Storage > proofs.
select (select count(*) from auth.users) as accounts_left, (select count(*) from public.societies) as societies_left,
  (select count(*) from storage.objects where bucket_id = 'proofs') as photos_left;

-- Society app: complete database. Contract: docs/SPEC.md, src/lib/api.ts, src/lib/types.ts.
--
-- How to use: open an EMPTY Supabase project, SQL Editor, paste this whole file, Run. It is one
-- transaction: either everything is created or nothing is. Works on Postgres 17.
--
-- How it is built
--   * private.*  holds the logic (security definer). The API does not expose this schema.
--   * public.*   holds the tables (RLS on, select only) and thin wrappers, which the app calls.
--   * Every function that changes members, dues or money first locks the society row
--     (private.lock_society) and only then checks anything. So such changes happen one at a time in
--     a society: receipt numbers cannot collide and two officers cannot record one payment twice.
--   * Functions that write must stay VOLATILE: the API runs STABLE ones in a read-only transaction.

begin;

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- ---------------------------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------------------------

create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  lang text not null check (lang in ('mr', 'hi', 'en'))
);

create table public.societies (
  id uuid primary key default gen_random_uuid(),
  join_id text not null unique check (join_id ~ '^[A-HJKMNP-Z2-9]{8}$'),
  name text not null,
  address text,
  city text,
  show_unpaid_names boolean not null default false,
  second_person_limit_paise bigint not null default 500000 check (second_person_limit_paise >= 0),
  upi_id text,
  created_at timestamptz not null default now()
);

create table public.flats (
  id uuid primary key default gen_random_uuid(),
  society_id uuid not null references public.societies (id),
  label text not null,
  -- "A 101", "a101" and "A101" are one flat.
  -- A-203, A 203 and a203 are one home; 1-12 and 11-2 stay two.
  label_key text not null generated always as (regexp_replace(regexp_replace(lower(label), '[\s–-]+', '-', 'g'), '(?<![0-9])-|-(?![0-9])', '', 'g')) stored,
  unique (society_id, label_key),
  unique (society_id, id)
);

create table public.members (
  id uuid primary key default gen_random_uuid(),
  society_id uuid not null references public.societies (id),
  flat_id uuid not null,
  user_id uuid references auth.users (id) on delete set null,
  full_name text not null,
  role text not null default 'member'
    check (role in ('chairman', 'co_chairman', 'secretary', 'low_secretary', 'treasurer', 'member')),
  post_name text,
  no_app boolean not null default false,
  show_phone boolean not null default false,
  status text not null default 'active' check (status in ('active', 'left')),
  powers_approved boolean not null default false,
  joined_at timestamptz,
  created_at timestamptz not null default now(),
  unique (society_id, id),
  foreign key (society_id, flat_id) references public.flats (society_id, id)
);
create index members_user on public.members (user_id) where user_id is not null;
create index members_flat on public.members (flat_id);

create table public.member_phones (
  member_id uuid primary key references public.members (id) on delete cascade,
  society_id uuid not null references public.societies (id),
  phone text not null
);

create table public.invites (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members (id) on delete cascade,
  code_hash bytea not null unique,
  expires_at timestamptz not null,
  used_at timestamptz,
  cancelled_at timestamptz,
  created_at timestamptz not null default now()
);
create index invites_member on public.invites (member_id);

-- typed_join_id is what the person typed. When no society has that ID the row is stored all the same,
-- with society_id null, so that the person cannot tell a real ID from a wrong one.
create table public.join_requests (
  id uuid primary key default gen_random_uuid(),
  society_id uuid references public.societies (id),
  typed_join_id text not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  full_name text not null,
  flat_label text not null,
  phone text,
  status text not null default 'waiting' check (status in ('waiting', 'approved', 'rejected')),
  created_at timestamptz not null default now()
);
create unique index join_requests_one_waiting on public.join_requests (user_id, typed_join_id) where status = 'waiting';
create index join_requests_society on public.join_requests (society_id, status);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  society_id uuid not null references public.societies (id),
  title text not null,
  details text,
  place text,
  starts_at timestamptz not null,
  visibility text not null check (visibility in ('society', 'open')),
  status text not null default 'active' check (status in ('active', 'cancelled')),
  created_by uuid not null,
  leftover_note text,
  created_at timestamptz not null default now(),
  unique (society_id, id),
  foreign key (society_id, created_by) references public.members (society_id, id)
);
create index events_society on public.events (society_id, starts_at);
create index events_creator on public.events (created_by);

create table public.public_events (
  event_id uuid primary key references public.events (id),
  society_id uuid not null references public.societies (id),
  society_name text not null,
  city text,
  title text not null,
  details text,
  place text,
  starts_at timestamptz not null,
  status text not null default 'active' check (status in ('active', 'cancelled'))
);
create index public_events_starts on public.public_events (starts_at);
create index public_events_society on public.public_events (society_id);

create table public.event_guests (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.public_events (event_id),
  user_id uuid not null references auth.users (id) on delete cascade,
  guest_name text not null,
  people_count int not null check (people_count between 1 and 50),
  created_at timestamptz not null default now(),
  unique (event_id, user_id)
);
create index event_guests_user on public.event_guests (user_id);

create table public.collections (
  id uuid primary key default gen_random_uuid(),
  society_id uuid not null references public.societies (id),
  event_id uuid unique,
  title text not null,
  amount_paise bigint not null check (amount_paise > 0),
  due_on date,
  created_by uuid not null,
  status text not null default 'open' check (status in ('open', 'cancelled')),
  created_at timestamptz not null default now(),
  unique (society_id, id),
  foreign key (society_id, event_id) references public.events (society_id, id),
  foreign key (society_id, created_by) references public.members (society_id, id)
);
create index collections_society on public.collections (society_id, created_at);

create table public.charges (
  id uuid primary key default gen_random_uuid(),
  society_id uuid not null references public.societies (id),
  collection_id uuid not null,
  flat_id uuid not null,
  amount_paise bigint not null check (amount_paise > 0),
  included boolean not null default true,
  state text not null default 'due' check (state in ('due', 'waiting', 'paid')),
  claimed_method text check (claimed_method in ('cash', 'upi', 'bank', 'cheque')),
  claimed_ref text,
  -- the live (not reversed) payment
  ledger_id uuid unique,
  unique (collection_id, flat_id),
  unique (society_id, id),
  check ((state = 'paid') = (ledger_id is not null)),
  check (included or state = 'due'),
  foreign key (society_id, collection_id) references public.collections (society_id, id),
  foreign key (society_id, flat_id) references public.flats (society_id, id)
);
create index charges_flat on public.charges (flat_id);

create table public.ledger_entries (
  id uuid primary key default gen_random_uuid(),
  society_id uuid not null references public.societies (id),
  entry_no int not null,
  kind text not null check (kind in ('income', 'expense')),
  -- positive for an entry, negative for the reversal of one
  amount_paise bigint not null,
  event_id uuid,
  collection_id uuid,
  charge_id uuid,
  flat_id uuid,
  category text check (category in (
    'lift', 'water', 'electricity', 'cleaning', 'security', 'repair', 'garden', 'festival', 'salary', 'office', 'other',
    'opening_balance', 'hall_rent', 'parking', 'interest', 'donation', 'sponsor', 'other_income')),
  note text,
  method text not null check (method in ('cash', 'upi', 'bank', 'cheque')),
  reference text,
  photo_path text,
  happened_on date not null,
  recorded_by uuid not null,
  approved_by uuid,
  reverses_id uuid unique references public.ledger_entries (id),
  request_id uuid,
  created_at timestamptz not null default now(),
  unique (society_id, entry_no),
  unique (society_id, request_id),
  check (case when reverses_id is null then amount_paise > 0 else amount_paise < 0 end),
  check ((charge_id is null) = (category is not null)),
  check ((charge_id is null) = (collection_id is null) and (charge_id is null) = (flat_id is null)),
  check (charge_id is null or kind = 'income'),
  foreign key (society_id, event_id) references public.events (society_id, id),
  foreign key (society_id, collection_id) references public.collections (society_id, id),
  foreign key (society_id, charge_id) references public.charges (society_id, id),
  foreign key (society_id, flat_id) references public.flats (society_id, id),
  foreign key (society_id, recorded_by) references public.members (society_id, id),
  foreign key (society_id, approved_by) references public.members (society_id, id)
);
create index ledger_collection on public.ledger_entries (collection_id);
create index ledger_event on public.ledger_entries (event_id);
create index ledger_photo on public.ledger_entries (photo_path) where photo_path is not null;
alter table public.charges add foreign key (ledger_id) references public.ledger_entries (id);

create table public.expense_requests (
  id uuid primary key default gen_random_uuid(),
  society_id uuid not null references public.societies (id),
  event_id uuid,
  amount_paise bigint not null check (amount_paise > 0),
  category text not null,
  note text,
  method text not null check (method in ('cash', 'upi', 'bank', 'cheque')),
  photo_path text,
  happened_on date not null,
  entered_by uuid not null,
  -- the login, because one person can hold two seats
  entered_user uuid references auth.users (id) on delete set null,
  status text not null default 'waiting' check (status in ('waiting', 'approved', 'rejected')),
  decided_by uuid,
  request_id uuid not null,
  created_at timestamptz not null default now(),
  unique (society_id, request_id),
  foreign key (society_id, event_id) references public.events (society_id, id),
  foreign key (society_id, entered_by) references public.members (society_id, id),
  foreign key (society_id, decided_by) references public.members (society_id, id)
);

create table public.month_checks (
  id uuid primary key default gen_random_uuid(),
  society_id uuid not null references public.societies (id),
  month date not null check (extract(day from month) = 1),
  app_balance_paise bigint not null,
  bank_paise bigint not null,
  cash_paise bigint not null,
  -- bank + cash - app: below zero means money is missing
  difference_paise bigint not null,
  photo_path text,
  checked_by uuid not null,
  created_at timestamptz not null default now(),
  foreign key (society_id, checked_by) references public.members (society_id, id)
);
create index month_checks_society on public.month_checks (society_id, month);

create table public.notices (
  id uuid primary key default gen_random_uuid(),
  society_id uuid not null references public.societies (id),
  title text not null,
  body text not null,
  created_by uuid not null,
  created_at timestamptz not null default now(),
  foreign key (society_id, created_by) references public.members (society_id, id)
);
create index notices_society on public.notices (society_id, created_at);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  society_id uuid not null references public.societies (id),
  type text not null check (type in ('notice', 'event', 'due', 'payment_confirmed', 'payment_rejected', 'payment_reversed',
    'join_request', 'joined', 'powers_needed', 'expense_waiting', 'payment_disputed')),
  params jsonb not null default '{}',
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user on public.notifications (user_id, society_id, created_at);

create table public.audit_log (
  id uuid primary key default gen_random_uuid(),
  society_id uuid not null references public.societies (id),
  actor uuid references public.members (id),
  action text not null,
  member_id uuid references public.members (id),
  details jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index audit_society on public.audit_log (society_id, created_at);

-- Wrong codes and join requests per person, for the limits.
create table private.tries (
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('code', 'join')),
  tried_at timestamptz not null default now()
);
create index tries_user on private.tries (user_id, kind, tried_at);

-- Every flat a login was ever linked to. Without it an officer could step out of a flat for a minute
-- and confirm that flat's payment.
create table private.seat_history (
  user_id uuid not null references auth.users (id) on delete cascade,
  member_id uuid not null references public.members (id) on delete cascade,
  flat_id uuid not null references public.flats (id),
  removed boolean not null default false,
  primary key (user_id, member_id, flat_id)
);

-- ---------------------------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------------------------

create function private.refuse_change() returns trigger language plpgsql set search_path = '' as $$
begin
  raise exception 'NOT_ALLOWED' using detail = 'This table is append-only.';
end $$;

create trigger append_only before update or delete on public.ledger_entries for each row execute function private.refuse_change();
create trigger append_only before update or delete on public.month_checks for each row execute function private.refuse_change();
create trigger append_only before update or delete on public.audit_log for each row execute function private.refuse_change();
create trigger no_truncate before truncate on public.ledger_entries for each statement execute function private.refuse_change();
create trigger no_truncate before truncate on public.month_checks for each statement execute function private.refuse_change();
create trigger no_truncate before truncate on public.audit_log for each statement execute function private.refuse_change();

create function private.remember_seat() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.user_id is not null then
    insert into private.seat_history (user_id, member_id, flat_id) values (new.user_id, new.id, new.flat_id)
    on conflict (user_id, member_id, flat_id) do update set removed = false;
  end if;
  return null;
end $$;
create trigger remember_seat after insert or update of user_id, flat_id on public.members
  for each row execute function private.remember_seat();

-- ---------------------------------------------------------------------------------------------
-- Helpers: who is asking, and what may they do
-- ---------------------------------------------------------------------------------------------

create function private.roles_for(p_right text) returns text[] language sql immutable set search_path = '' as $$
  select case p_right
    when 'ADMIN'  then array['chairman', 'co_chairman']
    when 'NOTICE' then array['chairman', 'co_chairman', 'secretary']
    when 'EVENT'  then array['chairman', 'co_chairman', 'secretary', 'low_secretary']
    when 'MONEY'  then array['chairman', 'co_chairman', 'secretary', 'treasurer']
  end
$$;

-- The caller's seat (member id) that carries this right in the society, or null.
-- 'MEMBER' = any active linked seat. Everything else also needs an approved role.
create function private.seat(p_society uuid, p_right text) returns uuid
language sql stable security definer set search_path = '' as $$
  select m.id from public.members m
  where m.society_id = p_society and m.user_id = auth.uid() and m.status = 'active'
    and (p_right = 'MEMBER' or (m.powers_approved and m.role = any (private.roles_for(p_right))))
  order by array_position(array['chairman', 'co_chairman', 'secretary', 'treasurer', 'low_secretary', 'member'], m.role), m.created_at, m.id
  limit 1
$$;

-- Events created by the caller as an approved low_secretary.
create function private.my_created_events() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select e.id from public.members m join public.events e on e.created_by = m.id
  where m.user_id = auth.uid() and m.status = 'active' and m.powers_approved and m.role = 'low_secretary'
$$;

create function private.low_seat(p_event uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select e.created_by from public.events e where e.id = p_event and e.id in (select private.my_created_events())
$$;

create function private.money_seat(p_society uuid, p_event uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select coalesce(private.seat(p_society, 'MONEY'), private.low_seat(p_event))
$$;

create function private.event_seat(p_society uuid, p_event uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select coalesce(private.seat(p_society, 'NOTICE'), private.low_seat(p_event))
$$;

-- For RLS policies.
create function private.my_societies() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select m.society_id from public.members m where m.user_id = auth.uid() and m.status = 'active'
$$;

create function private.my_societies_with(p_right text) returns setof uuid
language sql stable security definer set search_path = '' as $$
  select m.society_id from public.members m
  where m.user_id = auth.uid() and m.status = 'active' and m.powers_approved and m.role = any (private.roles_for(p_right))
$$;

create function private.names_shown(p_society uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select s.show_unpaid_names from public.societies s where s.id = p_society), false)
$$;

create function private.my_named_societies() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select s.id from public.societies s where s.show_unpaid_names and s.id in (select private.my_societies())
$$;

create function private.my_flats() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select m.flat_id from public.members m where m.user_id = auth.uid() and m.status = 'active'
$$;

create function private.my_guest_lists() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select e.id from public.events e where e.society_id in (select private.my_societies_with('EVENT'))
$$;

create function private.can_see_phone(p_member uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((
    select (m.user_id = auth.uid() and m.status = 'active') is true
        or private.seat(m.society_id, 'ADMIN') is not null
        or (m.show_phone and private.seat(m.society_id, 'MEMBER') is not null)
    from public.members m where m.id = p_member), false)
$$;

-- "Own" for the rule that nobody confirms their own flat's payment.
create function private.is_own_flat(p_flat uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.seat_history h where h.user_id = auth.uid() and h.flat_id = p_flat)
$$;

-- '<society id>/<random>.jpg' gives the society id, anything else gives null.
create function private.proof_society(p_name text) returns uuid language sql immutable set search_path = '' as $$
  select case when p_name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[A-Za-z0-9_-]{8,80}\.jpg$'
    then split_part(p_name, '/', 1)::uuid end
$$;

create function private.can_upload_proof(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.seat(s, 'MONEY'), private.seat(s, 'EVENT')) is not null from private.proof_society(p_name) s
$$;

-- Members see bill photos of recorded spending. A passbook photo shows who paid, so ordinary members
-- see it only when the society shows names, even if somebody also attached it to an expense.
create function private.can_read_proof(p_name text, p_owner text) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.seat(s, 'MONEY') is not null
      or (private.seat(s, 'MEMBER') is not null and (
            (p_owner = auth.uid()::text) is true
            or case when exists (select 1 from public.month_checks c where c.photo_path = p_name and c.society_id = s)
              then private.names_shown(s)
              else exists (select 1 from public.ledger_entries l where l.photo_path = p_name and l.society_id = s and l.kind = 'expense') end))
  from private.proof_society(p_name) s
$$;

-- ---------------------------------------------------------------------------------------------
-- Helpers used only inside other functions
-- ---------------------------------------------------------------------------------------------

-- The caller, who must still exist: a deleted account keeps a working token for up to an hour.
create function private.need_user() returns uuid
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists (select 1 from auth.users u where u.id = auth.uid()) then
    raise exception 'NOT_ALLOWED';
  end if;
  return auth.uid();
end $$;

create function private.need(p_society uuid, p_right text) returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare v_seat uuid := private.seat(p_society, p_right);
begin
  if v_seat is null then raise exception 'NOT_ALLOWED'; end if;
  return v_seat;
end $$;

-- For things looked up by id: an outsider gets the same answer as for an id that does not exist.
create function private.need_visible(p_society uuid) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if private.seat(p_society, 'MEMBER') is null then raise exception 'NOT_FOUND'; end if;
end $$;

create function private.lock_society(p_society uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform 1 from public.societies s where s.id = p_society for no key update;
end $$;

create function private.lock_user(p_user uuid) returns void
language sql volatile security definer set search_path = '' as $$
  select pg_advisory_xact_lock(hashtextextended('society-app-user:' || p_user::text, 0))
$$;

create function private.today() returns date language sql stable set search_path = '' as $$
  select (now() at time zone 'Asia/Kolkata')::date
$$;

create function private.clean(p_text text, p_max int, p_required boolean) returns text
language plpgsql immutable set search_path = '' as $$
declare v text := nullif(btrim(p_text, E' \t\r\n'), '');
begin
  if (p_required and v is null) or length(v) > p_max then raise exception 'BAD_INPUT'; end if;
  return v;
end $$;

create function private.clean_phone(p_phone text) returns text
language plpgsql immutable set search_path = '' as $$
declare v text := nullif(regexp_replace(coalesce(p_phone, ''), '[\s().-]', '', 'g'), '');
begin
  if v !~ '^\+?[0-9]{8,15}$' then raise exception 'BAD_INPUT'; end if;
  return v;
end $$;

create function private.check_amount(p_amount bigint) returns void
language plpgsql immutable set search_path = '' as $$
begin
  -- up to Rs 100 crore
  if p_amount is null or p_amount <= 0 or p_amount > 100000000000 then raise exception 'BAD_INPUT'; end if;
end $$;

create function private.check_one_of(p_value text, p_allowed text[]) returns void
language plpgsql immutable set search_path = '' as $$
begin
  if p_value is null or p_value <> all (p_allowed) then raise exception 'BAD_INPUT'; end if;
end $$;

create function private.check_method(p_method text) returns void language plpgsql immutable set search_path = '' as $$
begin
  perform private.check_one_of(p_method, array['cash', 'upi', 'bank', 'cheque']);
end $$;

create function private.check_role(p_role text) returns void language plpgsql immutable set search_path = '' as $$
begin
  perform private.check_one_of(p_role, array['chairman', 'co_chairman', 'secretary', 'low_secretary', 'treasurer', 'member']);
end $$;

create function private.check_happened_on(p_date date) returns void
language plpgsql stable set search_path = '' as $$
begin
  if p_date is null or p_date > private.today() or p_date < private.today() - 3660 then raise exception 'BAD_INPUT'; end if;
end $$;

create function private.check_photo(p_society uuid, p_path text) returns void
language plpgsql immutable set search_path = '' as $$
begin
  if p_path is not null and private.proof_society(p_path) is distinct from p_society then raise exception 'BAD_INPUT'; end if;
end $$;

-- 8 characters without 0 O 1 I L, from the system's secure random source. Bytes 248 and above are
-- dropped so that all 31 characters stay equally likely.
create function private.random_code() returns text
language plpgsql volatile set search_path = '' as $$
declare
  c_alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_bytes bytea;
  v_code text := '';
  v_i int;
  v_byte int;
begin
  while length(v_code) < 8 loop
    v_bytes := uuid_send(gen_random_uuid());
    foreach v_i in array array[0, 1, 2, 3, 4, 5, 9, 10, 11, 12, 13, 14, 15] loop  -- bytes 6 and 8 of a uuid are not fully random
      v_byte := get_byte(v_bytes, v_i);
      if v_byte < 248 and length(v_code) < 8 then
        v_code := v_code || substr(c_alphabet, 1 + v_byte % 31, 1);
      end if;
    end loop;
  end loop;
  return v_code;
end $$;

create function private.tidy_code(p_code text) returns text language sql immutable set search_path = '' as $$
  select left(upper(regexp_replace(coalesce(p_code, ''), '[\s-]', '', 'g')), 40)
$$;

create function private.hash_code(p_code text) returns bytea language sql immutable set search_path = '' as $$
  select sha256(convert_to(private.tidy_code(p_code), 'UTF8'))
$$;

-- "A-2" before "A-10".
create function private.flat_order(p_label text) returns text language sql immutable set search_path = '' as $$
  select substring(upper(p_label) from '^\D*') || lpad(coalesce(substring(p_label from '\d+'), ''), 20, '0') || upper(p_label)
$$;

create function private.flat_label(p_flat uuid) returns text language sql stable security definer set search_path = '' as $$
  select f.label from public.flats f where f.id = p_flat
$$;

create function private.member_name(p_member uuid) returns text language sql stable security definer set search_path = '' as $$
  select m.full_name from public.members m where m.id = p_member
$$;

create function private.find_or_add_flat(p_society uuid, p_label text) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_label text := regexp_replace(private.clean(p_label, 20, true), '\s+', ' ', 'g');
  v_id uuid;
begin
  insert into public.flats (society_id, label) values (p_society, v_label)
  on conflict (society_id, label_key) do nothing returning id into v_id;
  if v_id is null then
    select f.id into v_id from public.flats f
    where f.society_id = p_society and f.label_key = regexp_replace(regexp_replace(lower(v_label), '[\s–-]+', '-', 'g'), '(?<![0-9])-|-(?![0-9])', '', 'g');
  end if;
  return v_id;
end $$;

create function private.set_phone(p_member uuid, p_society uuid, p_phone text) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if p_phone is null then
    delete from public.member_phones p where p.member_id = p_member;
  else
    insert into public.member_phones (member_id, society_id, phone) values (p_member, p_society, p_phone)
    on conflict (member_id) do update set phone = excluded.phone;
  end if;
end $$;

create function private.people(p_society uuid) returns setof uuid
language sql stable security definer set search_path = '' as $$
  select distinct m.user_id from public.members m
  where m.society_id = p_society and m.status = 'active' and m.user_id is not null
$$;

create function private.people_with(p_society uuid, p_right text) returns setof uuid
language sql stable security definer set search_path = '' as $$
  select distinct m.user_id from public.members m
  where m.society_id = p_society and m.status = 'active' and m.user_id is not null
    and m.powers_approved and m.role = any (private.roles_for(p_right))
$$;

create function private.people_of_flat(p_flat uuid) returns setof uuid
language sql stable security definer set search_path = '' as $$
  select distinct m.user_id from public.members m
  where m.flat_id = p_flat and m.status = 'active' and m.user_id is not null
$$;

create function private.notify(p_users uuid[], p_society uuid, p_type text, p_params jsonb) returns void
language sql volatile security definer set search_path = '' as $$
  insert into public.notifications (user_id, society_id, type, params)
  select distinct u, p_society, p_type, jsonb_strip_nulls(p_params) from unnest(p_users) u where u is not null
$$;

create function private.audit(p_society uuid, p_actor uuid, p_action text, p_member uuid, p_details jsonb) returns void
language sql volatile security definer set search_path = '' as $$
  insert into public.audit_log (society_id, actor, action, member_id, details)
  values (p_society, p_actor, p_action, p_member, coalesce(p_details, '{}'))
$$;

-- Refuses when p_member is the last linked, approved admin seat. Call after lock_society.
create function private.guard_last_admin(p_society uuid, p_member uuid) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if exists (select 1 from public.members m where m.id = p_member and m.status = 'active' and m.user_id is not null
               and m.powers_approved and m.role = any (private.roles_for('ADMIN')))
     and not exists (select 1 from public.members m where m.society_id = p_society and m.id <> p_member and m.status = 'active'
               and m.user_id is not null and m.powers_approved and m.role = any (private.roles_for('ADMIN')))
  then raise exception 'LAST_ADMIN'; end if;
end $$;

-- After a seat is taken away: a person with no other seat here loses the society's messages too.
create function private.forget_messages(p_society uuid, p_user uuid) returns void
language sql volatile security definer set search_path = '' as $$
  delete from public.notifications n where n.society_id = p_society and n.user_id = p_user
    and not exists (select 1 from public.members m where m.society_id = p_society and m.user_id = p_user and m.status = 'active')
$$;

create function private.next_entry_no(p_society uuid) returns int
language sql volatile security definer set search_path = '' as $$
  select coalesce(max(l.entry_no), 0) + 1 from public.ledger_entries l where l.society_id = p_society
$$;

-- Tells the people of every included, unpaid home (or of one home) what they have to pay.
create function private.notify_due(p_collection uuid, p_charge uuid) returns void
language sql volatile security definer set search_path = '' as $$
  insert into public.notifications (user_id, society_id, type, params)
  select distinct m.user_id, c.society_id, 'due', jsonb_strip_nulls(jsonb_build_object('title', k.title, 'amount_paise', c.amount_paise,
    'flat', f.label, 'collection_id', k.id, 'event_id', k.event_id))
  from public.charges c
  join public.collections k on k.id = c.collection_id
  join public.flats f on f.id = c.flat_id
  join public.members m on m.flat_id = c.flat_id and m.status = 'active' and m.user_id is not null
  where c.collection_id = p_collection and c.included and c.state = 'due' and (p_charge is null or c.id = p_charge)
$$;

create function private.add_collection(p_society uuid, p_event uuid, p_title text, p_amount bigint, p_due_on date, p_excluded uuid[], p_seat uuid)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare v_id uuid;
begin
  perform private.check_amount(p_amount);
  if exists (select 1 from unnest(p_excluded) x where not exists (
      select 1 from public.flats f where f.id = x and f.society_id = p_society)) then
    raise exception 'BAD_INPUT';
  end if;
  insert into public.collections (society_id, event_id, title, amount_paise, due_on, created_by)
  values (p_society, p_event, p_title, p_amount, p_due_on, p_seat) returning id into v_id;
  insert into public.charges (society_id, collection_id, flat_id, amount_paise, included)
  select p_society, v_id, f.id, p_amount, f.id <> all (coalesce(p_excluded, '{}'))
  from public.flats f
  where f.society_id = p_society
    and exists (select 1 from public.members m where m.flat_id = f.id and m.status = 'active');
  perform private.notify_due(v_id, null);
  return v_id;
end $$;

-- ---------------------------------------------------------------------------------------------
-- Me
-- ---------------------------------------------------------------------------------------------

create function private.my_memberships() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'member_id', m.id,
      'society', jsonb_build_object('id', s.id, 'join_id', s.join_id, 'name', s.name, 'address', s.address, 'city', s.city,
        'show_unpaid_names', s.show_unpaid_names, 'second_person_limit_paise', s.second_person_limit_paise, 'upi_id', s.upi_id),
      'flat_id', m.flat_id, 'flat_label', f.label, 'full_name', m.full_name, 'role', m.role, 'post_name', m.post_name,
      'powers_approved', m.powers_approved, 'show_phone', m.show_phone)
    order by s.name, s.id, m.joined_at, m.id), '[]')
  from public.members m
  join public.societies s on s.id = m.society_id
  join public.flats f on f.id = m.flat_id
  where m.user_id = auth.uid() and m.status = 'active'
$$;

create function private.my_lang() returns jsonb
language sql stable security definer set search_path = '' as $$
  select to_jsonb(p.lang) from public.profiles p where p.user_id = auth.uid()
$$;

create function private.set_lang(p_lang text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform private.check_one_of(p_lang, array['mr', 'hi', 'en']);
  insert into public.profiles (user_id, lang) values (private.need_user(), p_lang)
  on conflict (user_id) do update set lang = excluded.lang;
  return null;
end $$;

create function private.set_show_phone(p_member uuid, p_show boolean) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
begin
  update public.members m set show_phone = coalesce(p_show, false)
  where m.id = p_member and m.user_id = auth.uid() and m.status = 'active';
  if not found then raise exception 'NOT_ALLOWED'; end if;
  return null;
end $$;

create function private.delete_my_account() returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_user uuid := private.need_user();
  v_society uuid;
  m record;
begin
  perform private.lock_user(v_user);
  for v_society in select distinct x.society_id from public.members x where x.user_id = v_user and x.status = 'active' order by 1 loop
    perform private.lock_society(v_society);
    if exists (select 1 from private.people(v_society) p where p <> v_user) then
      if exists (select 1 from private.people_with(v_society, 'ADMIN') p where p = v_user)
         and not exists (select 1 from private.people_with(v_society, 'ADMIN') p where p <> v_user) then
        raise exception 'LAST_ADMIN';
      end if;
    else
      -- Nobody is left to run this society's open events.
      update public.events e set status = 'cancelled' where e.society_id = v_society and e.visibility = 'open';
      update public.public_events e set status = 'cancelled' where e.society_id = v_society;
    end if;
  end loop;

  -- Seats held now, and seats an admin already removed while this person held them.
  for m in
    select x.* from public.members x where (x.user_id = v_user and x.status = 'active')
      or (x.status = 'left' and x.id in (select h.member_id from private.seat_history h where h.user_id = v_user and h.removed))
    order by x.id
  loop
    delete from public.member_phones p where p.member_id = m.id;
    delete from public.invites i where i.member_id = m.id and i.used_at is null;
    update public.notifications n set params = jsonb_set(n.params, '{name}', '"Deleted member"')
      where n.society_id = m.society_id and n.params ->> 'name' = m.full_name;
    update public.notifications n set params = jsonb_set(n.params, '{by}', '"Deleted member"')
      where n.society_id = m.society_id and n.params ->> 'by' = m.full_name;
    -- The last person listed in a flat keeps an empty seat, or the flat would silently drop out of the next dues.
    update public.members x set full_name = 'Deleted member', user_id = null, role = 'member', post_name = null, powers_approved = true,
      show_phone = false,
      status = case when exists (select 1 from public.members o where o.flat_id = m.flat_id and o.id <> m.id and o.status = 'active')
        then 'left' else m.status end
    where x.id = m.id;
    perform private.audit(m.society_id, null, 'account_deleted', m.id, null);
  end loop;

  delete from public.join_requests j where j.user_id = v_user;
  delete from public.event_guests g where g.user_id = v_user;
  delete from public.notifications n where n.user_id = v_user;
  delete from public.profiles p where p.user_id = v_user;
  delete from auth.users u where u.id = v_user;
  return null;
end $$;

-- ---------------------------------------------------------------------------------------------
-- Society and joining
-- ---------------------------------------------------------------------------------------------

create function private.create_society(p_name text, p_address text, p_city text, p_my_name text, p_flat text, p_phone text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_user uuid := private.need_user();
  v_name text := private.clean(p_name, 100, true);
  v_my_name text := private.clean(p_my_name, 80, true);
  v_phone text := private.clean_phone(p_phone);
  v_society uuid;
  v_join text;
  v_member uuid;
begin
  -- Slows down anyone making fake societies.
  if (select count(*) from public.members m join public.societies s on s.id = m.society_id
      where m.user_id = v_user and m.role = 'chairman' and s.created_at > now() - interval '1 hour') >= 3 then
    raise exception 'TOO_MANY_TRIES';
  end if;
  while v_society is null loop
    v_join := private.random_code();
    insert into public.societies (join_id, name, address, city)
    values (v_join, v_name, private.clean(p_address, 300, false), private.clean(p_city, 80, false))
    on conflict (join_id) do nothing returning id into v_society;
  end loop;
  insert into public.members (society_id, flat_id, user_id, full_name, role, powers_approved, joined_at)
  values (v_society, private.find_or_add_flat(v_society, p_flat), v_user, v_my_name, 'chairman', true, now())
  returning id into v_member;
  perform private.set_phone(v_member, v_society, v_phone);
  perform private.audit(v_society, v_member, 'society_created', v_member, null);
  return jsonb_build_object('society_id', v_society, 'member_id', v_member, 'join_id', v_join);
end $$;

create function private.update_society(p_society uuid, p_name text, p_address text, p_city text, p_upi_id text, p_show_unpaid_names boolean,
  p_second_person_limit_paise bigint) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_seat uuid;
  v_name text := private.clean(p_name, 100, true);
  v_address text := private.clean(p_address, 300, false);
  v_city text := private.clean(p_city, 80, false);
  v_upi text := private.clean(p_upi_id, 100, false);
  v_old public.societies;
begin
  perform private.lock_society(p_society);
  v_seat := private.need(p_society, 'ADMIN');
  if p_show_unpaid_names is null or p_second_person_limit_paise is null or p_second_person_limit_paise < 0
     or p_second_person_limit_paise > 100000000000 or v_upi !~ '^[A-Za-z0-9._-]+@[A-Za-z0-9.-]+$' then
    raise exception 'BAD_INPUT';
  end if;
  select * into v_old from public.societies s where s.id = p_society;
  update public.societies s set name = v_name, address = v_address, city = v_city, upi_id = v_upi,
    show_unpaid_names = p_show_unpaid_names, second_person_limit_paise = p_second_person_limit_paise
  where s.id = p_society;
  update public.public_events e set society_name = v_name, city = v_city where e.society_id = p_society;
  perform private.audit(p_society, v_seat, 'settings_changed', null, jsonb_build_object(
    'old', jsonb_build_object('name', v_old.name, 'upi_id', v_old.upi_id, 'show_unpaid_names', v_old.show_unpaid_names,
      'second_person_limit_paise', v_old.second_person_limit_paise),
    'new', jsonb_build_object('name', v_name, 'upi_id', v_upi, 'show_unpaid_names', p_show_unpaid_names,
      'second_person_limit_paise', p_second_person_limit_paise)));
  return null;
end $$;

-- True when the caller has already typed 5 wrong codes in the last hour. Call after lock_user.
create function private.too_many_codes(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select count(*) >= 5 from private.tries t where t.user_id = p_user and t.kind = 'code' and t.tried_at > now() - interval '1 hour'
$$;

-- A code that can be used right now, or no row.
create function private.live_invite(p_code text) returns setof public.invites
language sql stable security definer set search_path = '' as $$
  select i.* from public.invites i join public.members m on m.id = i.member_id
  where i.code_hash = private.hash_code(p_code) and i.used_at is null and i.cancelled_at is null and i.expires_at > now()
    and m.status = 'active' and m.user_id is null
$$;

-- preview_invite and claim_invite answer {ok:false} instead of raising: raising would undo the counted try.
create function private.preview_invite(p_code text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_user uuid := private.need_user();
  v_result jsonb;
begin
  perform private.lock_user(v_user);
  if private.too_many_codes(v_user) then return jsonb_build_object('ok', false, 'error', 'TOO_MANY_TRIES'); end if;
  select jsonb_build_object('ok', true, 'society_name', s.name, 'full_name', m.full_name, 'flat_label', f.label) into v_result
  from private.live_invite(p_code) i
  join public.members m on m.id = i.member_id
  join public.societies s on s.id = m.society_id
  join public.flats f on f.id = m.flat_id;
  if v_result is null then
    insert into private.tries (user_id, kind) values (v_user, 'code');
    return jsonb_build_object('ok', false, 'error', 'BAD_CODE');
  end if;
  return v_result;
end $$;

-- Links a login to a seat. The caller of this function has already checked that this is right.
-- Returns true when the seat's powers now wait for an admin.
create function private.link_seat(p_member uuid, p_user uuid, p_actor uuid) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
declare
  m public.members;
  v_params jsonb;
begin
  update public.members x set user_id = p_user, joined_at = now(), no_app = false, show_phone = false, powers_approved = (x.role = 'member')
  where x.id = p_member returning * into m;
  update public.invites i set cancelled_at = now() where i.member_id = p_member and i.used_at is null and i.cancelled_at is null;
  v_params := jsonb_build_object('name', m.full_name, 'flat', private.flat_label(m.flat_id));
  perform private.notify(array(select p from private.people_with(m.society_id, 'ADMIN') p where p <> p_user and p is distinct from auth.uid()),
    m.society_id, 'joined', v_params);
  if not m.powers_approved then
    perform private.notify(array(select p from private.people_with(m.society_id, 'ADMIN') p where p <> p_user), m.society_id, 'powers_needed', v_params);
  end if;
  perform private.audit(m.society_id, p_actor, 'joined', m.id, jsonb_build_object('role', m.role));
  return not m.powers_approved;
end $$;

create function private.claim_invite(p_code text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_user uuid := private.need_user();
  v_member uuid;
  v_society uuid;
  v_invite uuid;
  v_waiting boolean;
begin
  perform private.lock_user(v_user);
  if private.too_many_codes(v_user) then return jsonb_build_object('ok', false, 'error', 'TOO_MANY_TRIES'); end if;
  select m.society_id into v_society from private.live_invite(p_code) i join public.members m on m.id = i.member_id;
  if v_society is not null then
    perform private.lock_society(v_society);
    -- Look again: someone else may have used the code while we waited for the lock.
    select i.id, i.member_id into v_invite, v_member from private.live_invite(p_code) i;
  end if;
  if v_member is null then
    insert into private.tries (user_id, kind) values (v_user, 'code');
    return jsonb_build_object('ok', false, 'error', 'BAD_CODE');
  end if;
  update public.invites i set used_at = now() where i.id = v_invite;
  v_waiting := private.link_seat(v_member, v_user, v_member);
  update public.join_requests j set status = 'approved' where j.user_id = v_user and j.society_id = v_society and j.status = 'waiting';
  return jsonb_build_object('ok', true, 'society_id', v_society, 'member_id', v_member, 'needs_approval', v_waiting);
end $$;

create function private.request_join(p_join_id text, p_name text, p_flat text, p_phone text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_user uuid := private.need_user();
  v_join text := private.tidy_code(p_join_id);
  v_name text := private.clean(p_name, 80, true);
  v_flat text := private.clean(p_flat, 20, true);
  v_phone text := private.clean_phone(p_phone);
  v_society uuid;
begin
  if v_join = '' then raise exception 'BAD_INPUT'; end if;
  perform private.lock_user(v_user);
  -- Counted for wrong IDs too, or the limit itself would show which IDs are real.
  if (select count(*) from private.tries t where t.user_id = v_user and t.kind = 'join' and t.tried_at > now() - interval '1 day') >= 5 then
    raise exception 'TOO_MANY_TRIES';
  end if;
  insert into private.tries (user_id, kind) values (v_user, 'join');
  select s.id into v_society from public.societies s where s.join_id = v_join;
  insert into public.join_requests (society_id, typed_join_id, user_id, full_name, flat_label, phone)
  values (v_society, v_join, v_user, v_name, v_flat, v_phone)
  on conflict (user_id, typed_join_id) where status = 'waiting'
  do update set full_name = excluded.full_name, flat_label = excluded.flat_label, phone = excluded.phone, created_at = now();
  if v_society is not null then
    perform private.notify(array(select private.people_with(v_society, 'ADMIN')), v_society, 'join_request',
      jsonb_build_object('name', v_name, 'flat', v_flat));
  end if;
  return null;
end $$;

create function private.list_join_requests(p_society uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.need(p_society, 'ADMIN');
  return (select coalesce(jsonb_agg(jsonb_build_object('id', j.id, 'full_name', j.full_name, 'flat_label', j.flat_label, 'phone', j.phone,
      'created_at', j.created_at) order by j.created_at, j.id), '[]')
    from public.join_requests j where j.society_id = p_society and j.status = 'waiting');
end $$;

create function private.decide_join_request(p_request uuid, p_approve boolean) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  j public.join_requests;
  v_seat uuid;
  v_flat uuid;
  v_matches uuid[];
  v_member uuid;
begin
  select * into j from public.join_requests x where x.id = p_request;
  perform private.need_visible(j.society_id);
  if p_approve is null then raise exception 'BAD_INPUT'; end if;
  perform private.lock_society(j.society_id);
  v_seat := private.need(j.society_id, 'ADMIN');
  select * into j from public.join_requests x where x.id = p_request for update;
  if j.status is distinct from 'waiting' then raise exception 'ALREADY_DONE'; end if;
  update public.join_requests x set status = case when p_approve then 'approved' else 'rejected' end where x.id = p_request;
  if not p_approve then return null; end if;

  v_flat := private.find_or_add_flat(j.society_id, j.flat_label);
  if exists (select 1 from public.members m where m.flat_id = v_flat and m.user_id = j.user_id and m.status = 'active') then
    raise exception 'ALREADY_JOINED';
  end if;
  -- If the admin had already listed this very person, use that seat instead of listing them twice.
  v_matches := array(select m.id from public.members m where m.flat_id = v_flat and m.status = 'active' and m.user_id is null
    and lower(m.full_name) = lower(j.full_name));
  if cardinality(v_matches) = 1 then
    v_member := v_matches[1];
  else
    insert into public.members (society_id, flat_id, full_name, role) values (j.society_id, v_flat, j.full_name, 'member') returning id into v_member;
  end if;
  if j.phone is not null then
    insert into public.member_phones (member_id, society_id, phone) values (v_member, j.society_id, j.phone) on conflict (member_id) do nothing;
  end if;
  perform private.link_seat(v_member, j.user_id, v_seat);
  return null;
end $$;

-- ---------------------------------------------------------------------------------------------
-- Members
-- ---------------------------------------------------------------------------------------------

create function private.list_members(p_society uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_admin boolean := private.seat(p_society, 'ADMIN') is not null;
begin
  perform private.need(p_society, 'MEMBER');
  return (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'full_name', m.full_name, 'flat_id', m.flat_id, 'flat_label', f.label,
      'role', m.role, 'post_name', m.post_name, 'no_app', m.no_app, 'joined', m.user_id is not null, 'powers_approved', m.powers_approved,
      'phone', case when v_admin or m.show_phone or m.user_id = auth.uid() then p.phone end,
      'is_me', m.user_id is not distinct from auth.uid())
      order by private.flat_order(f.label), m.full_name, m.id), '[]')
    from public.members m join public.flats f on f.id = m.flat_id left join public.member_phones p on p.member_id = m.id
    where m.society_id = p_society and m.status = 'active');
end $$;

create function private.add_member(p_society uuid, p_name text, p_flat text, p_phone text, p_role text, p_post_name text, p_no_app boolean) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_seat uuid;
  v_member uuid;
  v_name text := private.clean(p_name, 80, true);
  v_phone text := private.clean_phone(p_phone);
begin
  perform private.lock_society(p_society);
  v_seat := private.need(p_society, 'ADMIN');
  perform private.check_role(p_role);
  insert into public.members (society_id, flat_id, full_name, role, post_name, no_app, powers_approved)
  values (p_society, private.find_or_add_flat(p_society, p_flat), v_name, p_role, private.clean(p_post_name, 60, false),
    coalesce(p_no_app, false), p_role = 'member')
  returning id into v_member;
  perform private.set_phone(v_member, p_society, v_phone);
  perform private.audit(p_society, v_seat, 'member_added', v_member, jsonb_build_object('role', p_role));
  return jsonb_build_object('member_id', v_member);
end $$;

-- Finds an active member for an ADMIN action, with the society locked.
create function private.lock_member(p_member uuid) returns public.members
language plpgsql volatile security definer set search_path = '' as $$
declare m public.members;
begin
  select * into m from public.members x where x.id = p_member;
  perform private.need_visible(m.society_id);
  perform private.lock_society(m.society_id);
  perform private.need(m.society_id, 'ADMIN');
  select * into m from public.members x where x.id = p_member and x.status = 'active' for update;
  if m.id is null then raise exception 'NOT_FOUND'; end if;
  return m;
end $$;

create function private.update_member(p_member uuid, p_name text, p_flat text, p_phone text, p_role text, p_post_name text, p_no_app boolean) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  m public.members := private.lock_member(p_member);
  v_seat uuid := private.seat(m.society_id, 'ADMIN');
  v_name text := private.clean(p_name, 80, true);
  v_phone text := private.clean_phone(p_phone);
  v_flat uuid;
begin
  perform private.check_role(p_role);
  if p_role <> all (private.roles_for('ADMIN')) then perform private.guard_last_admin(m.society_id, m.id); end if;
  v_flat := private.find_or_add_flat(m.society_id, p_flat);
  if v_flat = m.flat_id then
    -- same flat, maybe a nicer spelling of it
    update public.flats f set label = regexp_replace(private.clean(p_flat, 20, true), '\s+', ' ', 'g') where f.id = v_flat;
  end if;
  update public.members x set full_name = v_name, flat_id = v_flat, role = p_role, post_name = private.clean(p_post_name, 60, false),
    no_app = coalesce(p_no_app, false),
    -- Choosing a post for someone does not approve powers that are still waiting.
    powers_approved = case when p_role = 'member' then true when m.user_id is null then false else m.powers_approved end
  where x.id = m.id;
  perform private.set_phone(m.id, m.society_id, v_phone);
  if p_role <> m.role then
    perform private.audit(m.society_id, v_seat, 'role_changed', m.id, jsonb_build_object('old', m.role, 'new', p_role));
  end if;
  if v_flat <> m.flat_id then
    perform private.audit(m.society_id, v_seat, 'flat_changed', m.id, jsonb_build_object('old', m.flat_id, 'new', v_flat));
  end if;
  return null;
end $$;

create function private.issue_invite(p_member uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  m public.members := private.lock_member(p_member);
  v_code text;
  v_expires timestamptz := now() + interval '7 days';
  v_id uuid;
begin
  if m.user_id is not null then raise exception 'ALREADY_JOINED'; end if;
  update public.invites i set cancelled_at = now() where i.member_id = m.id and i.used_at is null and i.cancelled_at is null;
  while v_id is null loop
    v_code := private.random_code();
    insert into public.invites (member_id, code_hash, expires_at) values (m.id, private.hash_code(v_code), v_expires)
    on conflict (code_hash) do nothing returning id into v_id;
  end loop;
  perform private.audit(m.society_id, private.seat(m.society_id, 'ADMIN'), 'code_issued', m.id, null);
  return jsonb_build_object('code', v_code, 'expires_at', v_expires);
end $$;

create function private.approve_powers(p_member uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare m public.members := private.lock_member(p_member);
begin
  if m.user_id = auth.uid() then raise exception 'NOT_ALLOWED'; end if;  -- never yourself, not even through a second seat
  if m.user_id is null then raise exception 'BAD_INPUT'; end if;
  if m.powers_approved then raise exception 'ALREADY_DONE'; end if;
  update public.members x set powers_approved = true where x.id = m.id;
  perform private.audit(m.society_id, private.seat(m.society_id, 'ADMIN'), 'powers_approved', m.id, jsonb_build_object('role', m.role));
  return null;
end $$;

create function private.unlink_member(p_member uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  m public.members := private.lock_member(p_member);
  v_seat uuid := private.seat(m.society_id, 'ADMIN');
begin
  if m.user_id is null then raise exception 'ALREADY_DONE'; end if;
  perform private.guard_last_admin(m.society_id, m.id);
  update public.members x set user_id = null, joined_at = null, show_phone = false, powers_approved = (x.role = 'member') where x.id = m.id;
  perform private.forget_messages(m.society_id, m.user_id);
  perform private.audit(m.society_id, v_seat, 'unlinked', m.id, null);
  return null;
end $$;

create function private.remove_member(p_member uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  m public.members := private.lock_member(p_member);
  v_seat uuid := private.seat(m.society_id, 'ADMIN');
begin
  perform private.guard_last_admin(m.society_id, m.id);
  update public.members x set status = 'left', user_id = null, show_phone = false, powers_approved = false where x.id = m.id;
  update private.seat_history h set removed = true where h.member_id = m.id and h.user_id = m.user_id;
  delete from public.member_phones p where p.member_id = m.id;
  update public.invites i set cancelled_at = now() where i.member_id = m.id and i.used_at is null and i.cancelled_at is null;
  perform private.forget_messages(m.society_id, m.user_id);
  perform private.audit(m.society_id, v_seat, 'removed', m.id, jsonb_build_object('role', m.role));
  return null;
end $$;

-- ---------------------------------------------------------------------------------------------
-- Events
-- ---------------------------------------------------------------------------------------------

create function private.list_events(p_society uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.need(p_society, 'MEMBER');
  return (select coalesce(jsonb_agg(jsonb_build_object('id', e.id, 'society_id', e.society_id, 'title', e.title, 'details', e.details,
      'place', e.place, 'starts_at', e.starts_at, 'visibility', e.visibility, 'status', e.status, 'leftover_note', e.leftover_note,
      'created_by', e.created_by, 'collection_id', k.id, 'amount_paise', k.amount_paise,
      'can_manage', private.event_seat(e.society_id, e.id) is not null) order by e.starts_at desc, e.id), '[]')
    from public.events e left join public.collections k on k.event_id = e.id
    where e.society_id = p_society);
end $$;

create function private.create_event(p_society uuid, p_title text, p_details text, p_place text, p_starts_at timestamptz, p_visibility text,
  p_amount_paise bigint, p_due_on date, p_leftover_note text, p_excluded_flats uuid[]) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_seat uuid;
  v_title text := private.clean(p_title, 120, true);
  v_details text := private.clean(p_details, 2000, false);
  v_place text := private.clean(p_place, 200, false);
  v_event uuid;
begin
  perform private.lock_society(p_society);
  v_seat := private.need(p_society, 'EVENT');
  perform private.check_one_of(p_visibility, array['society', 'open']);
  if p_starts_at is null or (p_visibility = 'open' and p_starts_at < now()) then raise exception 'BAD_INPUT'; end if;
  if p_visibility = 'open' and (select count(*) from private.people(p_society)) < 3 then raise exception 'TOO_FEW_MEMBERS'; end if;
  -- A double tap or a retry on a bad network gives back the first one instead of charging everybody twice.
  select e.id into v_event from public.events e where e.society_id = p_society and e.created_by = v_seat and e.title = v_title
    and e.starts_at = p_starts_at and e.visibility = p_visibility and e.status = 'active' and e.created_at > now() - interval '2 minutes' limit 1;
  if v_event is not null then return jsonb_build_object('event_id', v_event); end if;

  insert into public.events (society_id, title, details, place, starts_at, visibility, created_by, leftover_note)
  values (p_society, v_title, v_details, v_place, p_starts_at, p_visibility, v_seat, private.clean(p_leftover_note, 500, false))
  returning id into v_event;
  if p_visibility = 'open' then
    insert into public.public_events (event_id, society_id, society_name, city, title, details, place, starts_at)
    select v_event, s.id, s.name, s.city, v_title, v_details, v_place, p_starts_at from public.societies s where s.id = p_society;
  end if;
  perform private.notify(array(select p from private.people(p_society) p where p <> auth.uid()), p_society, 'event',
    jsonb_build_object('title', v_title, 'event_id', v_event));
  if p_amount_paise is not null then
    perform private.add_collection(p_society, v_event, v_title, p_amount_paise, p_due_on, p_excluded_flats, v_seat);
  end if;
  return jsonb_build_object('event_id', v_event);
end $$;

-- Finds an active event the caller may edit, with the society locked.
create function private.lock_event(p_event uuid) returns public.events
language plpgsql volatile security definer set search_path = '' as $$
declare e public.events;
begin
  select * into e from public.events x where x.id = p_event;
  perform private.need_visible(e.society_id);
  perform private.lock_society(e.society_id);
  if private.event_seat(e.society_id, e.id) is null then raise exception 'NOT_ALLOWED'; end if;
  select * into e from public.events x where x.id = p_event for update;
  if e.status = 'cancelled' then raise exception 'ALREADY_DONE'; end if;
  return e;
end $$;

create function private.update_event(p_event uuid, p_title text, p_details text, p_place text, p_starts_at timestamptz) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  e public.events := private.lock_event(p_event);
  v_title text := private.clean(p_title, 120, true);
  v_details text := private.clean(p_details, 2000, false);
  v_place text := private.clean(p_place, 200, false);
begin
  if p_starts_at is null then raise exception 'BAD_INPUT'; end if;
  update public.events x set title = v_title, details = v_details, place = v_place, starts_at = p_starts_at where x.id = e.id;
  update public.public_events x set title = v_title, details = v_details, place = v_place, starts_at = p_starts_at where x.event_id = e.id;
  update public.collections k set title = v_title where k.event_id = e.id;
  return null;
end $$;

create function private.cancel_event(p_event uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare e public.events := private.lock_event(p_event);
begin
  update public.events x set status = 'cancelled' where x.id = e.id;
  update public.public_events x set status = 'cancelled' where x.event_id = e.id;
  update public.collections k set status = 'cancelled' where k.event_id = e.id;
  perform private.audit(e.society_id, private.event_seat(e.society_id, e.id), 'event_cancelled', null, jsonb_build_object('event_id', e.id));
  return null;
end $$;

create function private.list_public_events() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(to_jsonb(x) order by x.starts_at, x.event_id), '[]') from (
    select e.event_id, e.society_id, e.society_name, e.city, e.title, e.details, e.place, e.starts_at, e.status, g.people_count as my_people_count
    from public.public_events e left join public.event_guests g on g.event_id = e.event_id and g.user_id = auth.uid()
    where auth.uid() is not null and e.starts_at > now() - interval '1 day' and (e.status = 'active' or g.id is not null)
    order by e.starts_at, e.event_id limit 200) x
$$;

create function private.join_public_event(p_event uuid, p_name text, p_people int) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_user uuid := private.need_user();
  v_name text := private.clean(p_name, 80, true);
  e public.public_events;
begin
  if p_people is null or p_people not between 1 and 50 then raise exception 'BAD_INPUT'; end if;
  select * into e from public.public_events x where x.event_id = p_event for share;
  if e.event_id is null then raise exception 'NOT_FOUND'; end if;
  if e.status = 'cancelled' or e.starts_at < now() - interval '1 day' then raise exception 'ALREADY_DONE'; end if;
  insert into public.event_guests (event_id, user_id, guest_name, people_count) values (p_event, v_user, v_name, p_people)
  on conflict (event_id, user_id) do update set guest_name = excluded.guest_name, people_count = excluded.people_count;
  return null;
end $$;

create function private.leave_public_event(p_event uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
begin
  delete from public.event_guests g where g.event_id = p_event and g.user_id = private.need_user();
  return null;
end $$;

create function private.list_guests(p_event uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_society uuid := (select e.society_id from public.events e where e.id = p_event);
begin
  perform private.need_visible(v_society);
  perform private.need(v_society, 'EVENT');
  return (select coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'guest_name', g.guest_name, 'people_count', g.people_count)
      order by g.created_at, g.id), '[]') from public.event_guests g where g.event_id = p_event);
end $$;

-- ---------------------------------------------------------------------------------------------
-- Collections and charges
-- ---------------------------------------------------------------------------------------------

create function private.create_dues(p_society uuid, p_title text, p_amount_paise bigint, p_due_on date, p_excluded_flats uuid[]) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_seat uuid;
  v_title text := private.clean(p_title, 120, true);
  v_id uuid;
begin
  perform private.lock_society(p_society);
  v_seat := private.need(p_society, 'MONEY');
  -- double tap, as in create_event
  select k.id into v_id from public.collections k where k.society_id = p_society and k.event_id is null and k.created_by = v_seat and k.title = v_title
    and k.amount_paise = p_amount_paise and k.due_on is not distinct from p_due_on and k.status = 'open'
    and k.created_at > now() - interval '2 minutes' limit 1;
  if v_id is null then
    v_id := private.add_collection(p_society, null, v_title, p_amount_paise, p_due_on, p_excluded_flats, v_seat);
  end if;
  return jsonb_build_object('collection_id', v_id);
end $$;

create function private.list_collections(p_society uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.need(p_society, 'MEMBER');
  return (select coalesce(jsonb_agg(jsonb_build_object('collection_id', k.id, 'title', k.title, 'event_id', k.event_id, 'amount_paise', k.amount_paise,
      'due_on', k.due_on, 'status', k.status, 'can_manage', private.money_seat(k.society_id, k.event_id) is not null,
      'homes_total', c.total, 'homes_included', c.included, 'homes_paid', c.paid, 'homes_waiting', c.waiting,
      'expected_paise', c.expected, 'received_paise', coalesce(l.received, 0)) order by k.created_at desc, k.id), '[]')
    from public.collections k
    cross join lateral (select count(*) as total, count(*) filter (where x.included) as included, count(*) filter (where x.state = 'paid') as paid,
      count(*) filter (where x.state = 'waiting') as waiting, coalesce(sum(x.amount_paise) filter (where x.included), 0) as expected
      from public.charges x where x.collection_id = k.id) c
    cross join lateral (select sum(x.amount_paise) as received from public.ledger_entries x where x.collection_id = k.id) l
    where k.society_id = p_society);
end $$;

-- Officers get every home. An ordinary member gets every home when names are shown, otherwise only their own.
create function private.list_charges(p_collection uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  k public.collections;
  v_all boolean;
begin
  select * into k from public.collections x where x.id = p_collection;
  perform private.need_visible(k.society_id);
  v_all := private.money_seat(k.society_id, k.event_id) is not null or private.names_shown(k.society_id);
  return (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'flat_id', c.flat_id, 'flat_label', f.label,
      'people', coalesce((select string_agg(m.full_name, ', ' order by m.created_at, m.id) from public.members m where m.flat_id = c.flat_id and m.status = 'active'), ''),
      'amount_paise', c.amount_paise, 'included', c.included, 'state', c.state, 'claimed_method', c.claimed_method, 'claimed_ref', c.claimed_ref,
      'ledger_id', c.ledger_id, 'is_mine', private.is_own_flat(c.flat_id)) order by private.flat_order(f.label)), '[]')
    from public.charges c join public.flats f on f.id = c.flat_id
    where c.collection_id = p_collection and (v_all or c.flat_id in (select private.my_flats())));
end $$;

-- Finds a charge the caller may manage, with the society locked.
create function private.lock_charge(p_charge uuid) returns public.charges
language plpgsql volatile security definer set search_path = '' as $$
declare
  c public.charges;
  v_event uuid;
begin
  select * into c from public.charges x where x.id = p_charge;
  perform private.need_visible(c.society_id);
  perform private.lock_society(c.society_id);
  select k.event_id into v_event from public.collections k where k.id = c.collection_id;
  if private.money_seat(c.society_id, v_event) is null then raise exception 'NOT_ALLOWED'; end if;
  select * into c from public.charges x where x.id = p_charge for update;
  return c;
end $$;

create function private.set_included(p_charge uuid, p_included boolean) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  c public.charges := private.lock_charge(p_charge);
  k public.collections;
begin
  select * into k from public.collections x where x.id = c.collection_id;
  if p_included is null then raise exception 'BAD_INPUT'; end if;
  if k.status <> 'open' then raise exception 'ALREADY_DONE'; end if;
  if c.included = p_included then return null; end if;
  -- 'waiting' too: the money may already be in the bank, so an officer must confirm or reject it first.
  if c.state <> 'due' then raise exception 'HAS_PAYMENT'; end if;
  update public.charges x set included = p_included, amount_paise = k.amount_paise where x.id = c.id;
  if p_included then perform private.notify_due(k.id, c.id); end if;
  perform private.audit(c.society_id, private.money_seat(c.society_id, k.event_id), case when p_included then 'home_included' else 'home_excluded' end,
    null, jsonb_build_object('collection_id', k.id, 'flat_id', c.flat_id));
  return null;
end $$;

-- Finds an open collection the caller may manage, with the society locked.
create function private.lock_collection(p_collection uuid) returns public.collections
language plpgsql volatile security definer set search_path = '' as $$
declare k public.collections;
begin
  select * into k from public.collections x where x.id = p_collection;
  perform private.need_visible(k.society_id);
  perform private.lock_society(k.society_id);
  if private.money_seat(k.society_id, k.event_id) is null then raise exception 'NOT_ALLOWED'; end if;
  select * into k from public.collections x where x.id = p_collection for update;
  if k.status <> 'open' then raise exception 'ALREADY_DONE'; end if;
  return k;
end $$;

-- Homes that have paid, or say they have, keep the old amount: that is what they paid.
create function private.change_amount(p_collection uuid, p_amount_paise bigint) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare k public.collections := private.lock_collection(p_collection);
begin
  perform private.check_amount(p_amount_paise);
  if k.amount_paise = p_amount_paise then return null; end if;
  update public.collections x set amount_paise = p_amount_paise where x.id = k.id;
  update public.charges c set amount_paise = p_amount_paise where c.collection_id = k.id and c.state = 'due';
  perform private.notify_due(k.id, null);
  perform private.audit(k.society_id, private.money_seat(k.society_id, k.event_id), 'amount_changed', null,
    jsonb_build_object('collection_id', k.id, 'old', k.amount_paise, 'new', p_amount_paise));
  return null;
end $$;

create function private.cancel_collection(p_collection uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare k public.collections := private.lock_collection(p_collection);
begin
  update public.collections x set status = 'cancelled' where x.id = k.id;
  perform private.audit(k.society_id, private.money_seat(k.society_id, k.event_id), 'collection_cancelled', null, jsonb_build_object('collection_id', k.id));
  return null;
end $$;

-- ---------------------------------------------------------------------------------------------
-- Money
-- ---------------------------------------------------------------------------------------------

create function private.my_dues(p_society uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.need(p_society, 'MEMBER');
  return (select coalesce(jsonb_agg(jsonb_build_object('charge_id', c.id, 'flat_id', c.flat_id, 'flat_label', f.label, 'collection_id', k.id,
      'title', k.title, 'event_id', k.event_id, 'amount_paise', c.amount_paise, 'due_on', k.due_on, 'included', c.included, 'state', c.state,
      'receipt_no', l.entry_no, 'paid_on', l.happened_on, 'ledger_id', l.id)
      order by (c.included and c.state <> 'paid') desc, k.due_on nulls last, k.created_at desc, private.flat_order(f.label)), '[]')
    from public.charges c
    join public.collections k on k.id = c.collection_id
    join public.flats f on f.id = c.flat_id
    left join public.ledger_entries l on l.id = c.ledger_id
    where c.society_id = p_society and c.flat_id in (select private.my_flats()) and (k.status = 'open' or c.state <> 'due'));
end $$;

create function private.report_payment(p_charge uuid, p_method text, p_reference text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  c public.charges;
  v_ref text := private.clean(p_reference, 100, false);
begin
  select * into c from public.charges x where x.id = p_charge;
  perform private.need_visible(c.society_id);
  perform private.lock_society(c.society_id);
  -- Checked before the state, so that the answer says nothing about another flat's payment.
  if c.flat_id not in (select private.my_flats()) then raise exception 'NOT_ALLOWED'; end if;
  perform private.check_method(p_method);
  select * into c from public.charges x where x.id = p_charge for update;
  if not c.included then raise exception 'BAD_INPUT'; end if;
  if c.state = 'paid' or (select k.status from public.collections k where k.id = c.collection_id) <> 'open' then raise exception 'ALREADY_DONE'; end if;
  update public.charges x set state = 'waiting', claimed_method = p_method, claimed_ref = v_ref where x.id = c.id;
  return null;
end $$;

create function private.confirm_payment(p_charge uuid, p_method text, p_reference text, p_request_id uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  c public.charges := private.lock_charge(p_charge);
  k public.collections;
  v_seat uuid;
  v_ref text := private.clean(p_reference, 100, false);
  l public.ledger_entries;
begin
  if p_request_id is null then raise exception 'BAD_INPUT'; end if;
  select * into k from public.collections x where x.id = c.collection_id;
  v_seat := private.money_seat(c.society_id, k.event_id);
  select * into l from public.ledger_entries x where x.society_id = c.society_id and x.request_id = p_request_id;
  if l.id is not null then
    if l.charge_id is distinct from c.id then raise exception 'BAD_INPUT'; end if;
    return jsonb_build_object('entry_no', l.entry_no);
  end if;
  if private.is_own_flat(c.flat_id) then raise exception 'OWN_PAYMENT'; end if;
  perform private.check_method(p_method);
  if not c.included then raise exception 'BAD_INPUT'; end if;
  -- After a collection is cancelled, money a member already reported can still be recorded.
  if c.state = 'paid' or (k.status <> 'open' and c.state <> 'waiting') then raise exception 'ALREADY_DONE'; end if;

  insert into public.ledger_entries (society_id, entry_no, kind, amount_paise, event_id, collection_id, charge_id, flat_id, method, reference,
    happened_on, recorded_by, request_id)
  values (c.society_id, private.next_entry_no(c.society_id), 'income', c.amount_paise, k.event_id, k.id, c.id, c.flat_id, p_method, v_ref,
    private.today(), v_seat, p_request_id)
  returning * into l;
  update public.charges x set state = 'paid', ledger_id = l.id where x.id = c.id;
  perform private.notify(array(select private.people_of_flat(c.flat_id)), c.society_id, 'payment_confirmed', jsonb_build_object('title', k.title,
    'amount_paise', l.amount_paise, 'flat', private.flat_label(c.flat_id), 'by', private.member_name(v_seat), 'ledger_id', l.id,
    'collection_id', k.id, 'event_id', k.event_id));
  return jsonb_build_object('entry_no', l.entry_no);
end $$;

create function private.reject_payment(p_charge uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  c public.charges := private.lock_charge(p_charge);
  k public.collections;
begin
  if c.state <> 'waiting' then raise exception 'ALREADY_DONE'; end if;
  select * into k from public.collections x where x.id = c.collection_id;
  update public.charges x set state = 'due', claimed_method = null, claimed_ref = null, amount_paise = k.amount_paise where x.id = c.id;
  perform private.notify(array(select private.people_of_flat(c.flat_id)), c.society_id, 'payment_rejected', jsonb_build_object('title', k.title,
    'amount_paise', c.amount_paise, 'flat', private.flat_label(c.flat_id), 'by', private.member_name(private.money_seat(c.society_id, k.event_id)),
    'collection_id', k.id, 'event_id', k.event_id));
  return null;
end $$;

-- "This is not correct", from a person of the flat. Tells the officers once per payment.
create function private.dispute_payment(p_ledger uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  l public.ledger_entries;
  v_seat uuid;
begin
  select * into l from public.ledger_entries x where x.id = p_ledger;
  if l.id is null or l.flat_id is null or l.reverses_id is not null or l.flat_id not in (select private.my_flats()) then
    raise exception 'NOT_FOUND';
  end if;
  perform private.lock_society(l.society_id);
  if exists (select 1 from public.ledger_entries r where r.reverses_id = l.id) then raise exception 'ALREADY_DONE'; end if;
  if exists (select 1 from public.audit_log a where a.society_id = l.society_id and a.action = 'payment_disputed' and a.details ->> 'ledger_id' = l.id::text) then
    return null;
  end if;
  v_seat := private.seat(l.society_id, 'MEMBER');
  perform private.notify(
    array(select private.people_with(l.society_id, 'MONEY')) || array(select m.user_id from public.events e join public.members m on m.id = e.created_by
      where e.id = l.event_id and m.status = 'active' and m.powers_approved and m.role = 'low_secretary'),
    l.society_id, 'payment_disputed', jsonb_build_object('title', (select k.title from public.collections k where k.id = l.collection_id),
    'amount_paise', l.amount_paise, 'flat', private.flat_label(l.flat_id), 'name', private.member_name(v_seat), 'ledger_id', l.id,
    'collection_id', l.collection_id, 'event_id', l.event_id));
  perform private.audit(l.society_id, v_seat, 'payment_disputed', null, jsonb_build_object('ledger_id', l.id));
  return null;
end $$;

create function private.need_event(p_society uuid, p_event uuid) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if p_event is not null and not exists (select 1 from public.events e where e.id = p_event and e.society_id = p_society) then
    raise exception 'NOT_FOUND';
  end if;
end $$;

create function private.money_summary(p_society uuid, p_event uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.need(p_society, 'MEMBER');
  perform private.need_event(p_society, p_event);
  return (select jsonb_build_object(
      'collected_paise', coalesce(sum(l.amount_paise) filter (where l.kind = 'income'), 0),
      'spent_paise', coalesce(sum(l.amount_paise) filter (where l.kind = 'expense'), 0),
      'left_paise', coalesce(sum(case l.kind when 'income' then l.amount_paise else -l.amount_paise end), 0))
    from public.ledger_entries l where l.society_id = p_society and (p_event is null or l.event_id = p_event));
end $$;

-- When names are hidden from the caller, payments of homes become one row per collection without any date. The groups come
-- first and in the order the collections were made: a place among the dated rows would show when somebody paid.
create function private.list_money(p_society uuid, p_event uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_names boolean;
  v_money boolean := private.seat(p_society, 'MONEY') is not null;
  v_mine uuid[] := array(select private.my_created_events());
  v_groups jsonb;
  v_rows jsonb;
begin
  perform private.need(p_society, 'MEMBER');
  perform private.need_event(p_society, p_event);
  v_names := v_money or private.names_shown(p_society);

  select jsonb_agg(jsonb_build_object('id', g.id, 'entry_no', null, 'kind', 'income', 'amount_paise', g.amount, 'title', g.title, 'note', null,
      'category', null, 'method', null, 'happened_on', null, 'photo_path', null, 'recorded_by', null, 'approved_by', null, 'flat_label', null,
      'homes_count', g.homes, 'is_group', true, 'reverses_no', null, 'reversed', false, 'can_reverse', false) order by g.created_at desc, g.id)
  into v_groups
  from (
    select k.id, k.title, k.created_at, sum(l.amount_paise) as amount, count(*) filter (where l.amount_paise > 0) - count(*) filter (where l.amount_paise < 0) as homes
    from public.ledger_entries l join public.collections k on k.id = l.collection_id
    where l.society_id = p_society and (p_event is null or l.event_id = p_event)
      and not (v_names or coalesce(l.event_id = any (v_mine), false))
    group by k.id having sum(l.amount_paise) <> 0
  ) g;

  select jsonb_agg(jsonb_build_object('id', l.id, 'entry_no', l.entry_no, 'kind', l.kind, 'amount_paise', l.amount_paise,
      'title', coalesce(k.title, l.category), 'note', l.note, 'category', l.category, 'method', l.method, 'happened_on', l.happened_on,
      'photo_path', l.photo_path, 'recorded_by', private.member_name(l.recorded_by), 'approved_by', private.member_name(l.approved_by),
      'flat_label', private.flat_label(l.flat_id), 'homes_count', null, 'is_group', false, 'reverses_no', o.entry_no, 'reversed', r.id is not null,
      'can_reverse', l.reverses_id is null and r.id is null and (v_money or coalesce(l.event_id = any (v_mine), false))
        and not (l.flat_id is not null and private.is_own_flat(l.flat_id))) order by l.happened_on desc, l.entry_no desc)
  into v_rows
  from public.ledger_entries l
  left join public.collections k on k.id = l.collection_id
  left join public.ledger_entries o on o.id = l.reverses_id
  left join public.ledger_entries r on r.reverses_id = l.id
  where l.society_id = p_society and (p_event is null or l.event_id = p_event)
    and (l.charge_id is null or v_names or coalesce(l.event_id = any (v_mine), false));

  return coalesce(v_groups, '[]') || coalesce(v_rows, '[]');
end $$;

create function private.add_expense(p_society uuid, p_event uuid, p_amount_paise bigint, p_category text, p_note text, p_method text, p_happened_on date,
  p_photo_path text, p_request_id uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_seat uuid;
  v_note text := private.clean(p_note, 500, false);
  v_status text;
  v_kind text;
begin
  perform private.lock_society(p_society);
  v_seat := private.money_seat(p_society, p_event);
  if v_seat is null then raise exception 'NOT_ALLOWED'; end if;
  perform private.need_event(p_society, p_event);
  perform private.check_amount(p_amount_paise);
  perform private.check_one_of(p_category, array['lift', 'water', 'electricity', 'cleaning', 'security', 'repair', 'garden', 'festival', 'salary', 'office', 'other']);
  perform private.check_method(p_method);
  perform private.check_happened_on(p_happened_on);
  perform private.check_photo(p_society, p_photo_path);
  if p_request_id is null then raise exception 'BAD_INPUT'; end if;

  select r.status into v_status from public.expense_requests r where r.society_id = p_society and r.request_id = p_request_id;
  if v_status is not null then return jsonb_build_object('waiting', v_status = 'waiting'); end if;
  select l.kind into v_kind from public.ledger_entries l where l.society_id = p_society and l.request_id = p_request_id;
  if v_kind = 'expense' then return jsonb_build_object('waiting', false); end if;
  if v_kind is not null then raise exception 'BAD_INPUT'; end if;

  if p_amount_paise > (select s.second_person_limit_paise from public.societies s where s.id = p_society) then
    insert into public.expense_requests (society_id, event_id, amount_paise, category, note, method, photo_path, happened_on, entered_by, entered_user, request_id)
    values (p_society, p_event, p_amount_paise, p_category, v_note, p_method, p_photo_path, p_happened_on, v_seat, auth.uid(), p_request_id);
    perform private.notify(array(select p from private.people_with(p_society, 'MONEY') p where p <> auth.uid()), p_society, 'expense_waiting',
      jsonb_build_object('title', p_category, 'amount_paise', p_amount_paise, 'by', private.member_name(v_seat), 'event_id', p_event));
    return jsonb_build_object('waiting', true);
  end if;
  insert into public.ledger_entries (society_id, entry_no, kind, amount_paise, event_id, category, note, method, photo_path, happened_on, recorded_by, request_id)
  values (p_society, private.next_entry_no(p_society), 'expense', p_amount_paise, p_event, p_category, v_note, p_method, p_photo_path, p_happened_on, v_seat, p_request_id);
  return jsonb_build_object('waiting', false);
end $$;

create function private.add_income(p_society uuid, p_event uuid, p_amount_paise bigint, p_category text, p_note text, p_method text, p_happened_on date,
  p_request_id uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_seat uuid;
  v_note text := private.clean(p_note, 500, false);
  l public.ledger_entries;
begin
  perform private.lock_society(p_society);
  v_seat := private.money_seat(p_society, p_event);
  if v_seat is null then raise exception 'NOT_ALLOWED'; end if;
  perform private.need_event(p_society, p_event);
  perform private.check_amount(p_amount_paise);
  perform private.check_one_of(p_category, array['opening_balance', 'hall_rent', 'parking', 'interest', 'donation', 'sponsor', 'other_income']);
  perform private.check_method(p_method);
  perform private.check_happened_on(p_happened_on);
  if p_request_id is null or exists (select 1 from public.expense_requests r where r.society_id = p_society and r.request_id = p_request_id) then
    raise exception 'BAD_INPUT';
  end if;
  select * into l from public.ledger_entries x where x.society_id = p_society and x.request_id = p_request_id;
  if l.id is not null then
    if l.kind <> 'income' or l.charge_id is not null then raise exception 'BAD_INPUT'; end if;
    return jsonb_build_object('entry_no', l.entry_no);
  end if;
  -- Money the society had before it used the app: main pot only, and one at a time.
  if p_category = 'opening_balance' then
    if p_event is not null then raise exception 'BAD_INPUT'; end if;
    if exists (select 1 from public.ledger_entries x where x.society_id = p_society and x.category = 'opening_balance' and x.reverses_id is null
        and not exists (select 1 from public.ledger_entries r where r.reverses_id = x.id)) then
      raise exception 'ALREADY_DONE';
    end if;
  end if;
  insert into public.ledger_entries (society_id, entry_no, kind, amount_paise, event_id, category, note, method, happened_on, recorded_by, request_id)
  values (p_society, private.next_entry_no(p_society), 'income', p_amount_paise, p_event, p_category, v_note, p_method, p_happened_on, v_seat, p_request_id)
  returning * into l;
  return jsonb_build_object('entry_no', l.entry_no);
end $$;

create function private.list_expense_requests(p_society uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_money boolean := private.seat(p_society, 'MONEY') is not null;
begin
  if not v_money then perform private.need(p_society, 'EVENT'); end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'amount_paise', r.amount_paise, 'category', r.category, 'note', r.note, 'method', r.method,
      'photo_path', r.photo_path, 'happened_on', r.happened_on, 'entered_by_name', private.member_name(r.entered_by),
      'mine', r.entered_user is not distinct from auth.uid()) order by r.created_at, r.id), '[]')
    from public.expense_requests r
    where r.society_id = p_society and r.status = 'waiting' and (v_money or r.event_id in (select private.my_created_events())));
end $$;

create function private.decide_expense(p_expense uuid, p_approve boolean) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  r public.expense_requests;
  v_seat uuid;
begin
  select * into r from public.expense_requests x where x.id = p_expense;
  perform private.need_visible(r.society_id);
  perform private.lock_society(r.society_id);
  v_seat := private.need(r.society_id, 'MONEY');
  if p_approve is null then raise exception 'BAD_INPUT'; end if;
  select * into r from public.expense_requests x where x.id = p_expense for update;
  if r.status <> 'waiting' then raise exception 'ALREADY_DONE'; end if;
  -- By login and by seat. Taking back your own entry is fine, approving it is not.
  if p_approve and (r.entered_user is not distinct from auth.uid()
      or exists (select 1 from public.members m where m.id = r.entered_by and m.user_id = auth.uid())) then
    raise exception 'OWN_EXPENSE';
  end if;
  update public.expense_requests x set status = case when p_approve then 'approved' else 'rejected' end, decided_by = v_seat where x.id = r.id;
  if p_approve then
    insert into public.ledger_entries (society_id, entry_no, kind, amount_paise, event_id, category, note, method, photo_path, happened_on, recorded_by, approved_by, request_id)
    values (r.society_id, private.next_entry_no(r.society_id), 'expense', r.amount_paise, r.event_id, r.category, r.note, r.method, r.photo_path, r.happened_on,
      r.entered_by, v_seat, r.request_id);
  end if;
  return null;
end $$;

create function private.reverse_entry(p_ledger uuid, p_reason text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  l public.ledger_entries;
  k public.collections;
  v_seat uuid;
  v_reason text := private.clean(p_reason, 300, true);
begin
  select * into l from public.ledger_entries x where x.id = p_ledger;
  perform private.need_visible(l.society_id);
  perform private.lock_society(l.society_id);
  v_seat := private.money_seat(l.society_id, l.event_id);
  if v_seat is null or l.reverses_id is not null then raise exception 'NOT_ALLOWED'; end if;
  if l.flat_id is not null and private.is_own_flat(l.flat_id) then raise exception 'OWN_PAYMENT'; end if;
  if exists (select 1 from public.ledger_entries r where r.reverses_id = l.id) then raise exception 'ALREADY_DONE'; end if;

  insert into public.ledger_entries (society_id, entry_no, kind, amount_paise, event_id, collection_id, charge_id, flat_id, category, note, method, reference,
    happened_on, recorded_by, reverses_id)
  values (l.society_id, private.next_entry_no(l.society_id), l.kind, -l.amount_paise, l.event_id, l.collection_id, l.charge_id, l.flat_id, l.category, v_reason,
    l.method, l.reference, private.today(), v_seat, l.id);
  if l.charge_id is not null then
    select * into k from public.collections x where x.id = l.collection_id;
    update public.charges c set state = 'due', ledger_id = null, claimed_method = null, claimed_ref = null, amount_paise = k.amount_paise where c.id = l.charge_id;
    perform private.notify(array(select private.people_of_flat(l.flat_id)), l.society_id, 'payment_reversed', jsonb_build_object('title', k.title,
      'amount_paise', l.amount_paise, 'flat', private.flat_label(l.flat_id), 'by', private.member_name(v_seat), 'ledger_id', l.id,
      'collection_id', k.id, 'event_id', k.event_id));
  end if;
  return null;
end $$;

-- An ordinary member does not get the passbook photo while names are hidden: it shows who paid.
create function private.month_check_json(c public.month_checks, p_photo boolean) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', c.id, 'month', c.month, 'app_balance_paise', c.app_balance_paise, 'bank_paise', c.bank_paise, 'cash_paise', c.cash_paise,
    'difference_paise', c.difference_paise, 'photo_path', case when p_photo then c.photo_path end, 'checked_by_name', private.member_name(c.checked_by),
    'created_at', c.created_at)
$$;

-- The app's balance is taken as it stood at the end of that month (for this month: now).
create function private.save_month_check(p_society uuid, p_month date, p_bank_paise bigint, p_cash_paise bigint, p_photo_path text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_seat uuid;
  v_app bigint;
  c public.month_checks;
begin
  perform private.lock_society(p_society);
  v_seat := private.need(p_society, 'MONEY');
  if p_month is null or extract(day from p_month) <> 1 or p_month > private.today() or p_month < private.today() - 3660
     or p_bank_paise is null or p_cash_paise is null or p_cash_paise < 0 or abs(p_bank_paise) > 1000000000000 or p_cash_paise > 1000000000000 then
    raise exception 'BAD_INPUT';
  end if;
  perform private.check_photo(p_society, p_photo_path);
  select coalesce(sum(case l.kind when 'income' then l.amount_paise else -l.amount_paise end), 0) into v_app
  from public.ledger_entries l where l.society_id = p_society and l.happened_on < (p_month + interval '1 month')::date;
  select * into c from public.month_checks x where x.society_id = p_society and x.month = p_month and x.bank_paise = p_bank_paise and x.cash_paise = p_cash_paise
    and x.app_balance_paise = v_app and x.photo_path is not distinct from p_photo_path and x.checked_by = v_seat and x.created_at > now() - interval '2 minutes' limit 1;
  if c.id is null then
    insert into public.month_checks (society_id, month, app_balance_paise, bank_paise, cash_paise, difference_paise, photo_path, checked_by)
    values (p_society, p_month, v_app, p_bank_paise, p_cash_paise, p_bank_paise + p_cash_paise - v_app, p_photo_path, v_seat) returning * into c;
  end if;
  return private.month_check_json(c, true);
end $$;

create function private.list_month_checks(p_society uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_photo boolean := private.seat(p_society, 'MONEY') is not null or private.names_shown(p_society);
begin
  perform private.need(p_society, 'MEMBER');
  return (select coalesce(jsonb_agg(private.month_check_json(c, v_photo) order by c.month desc, c.created_at desc), '[]')
    from public.month_checks c where c.society_id = p_society);
end $$;

-- ---------------------------------------------------------------------------------------------
-- Notices and notifications
-- ---------------------------------------------------------------------------------------------

create function private.list_notices(p_society uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.need(p_society, 'MEMBER');
  return (select coalesce(jsonb_agg(jsonb_build_object('id', n.id, 'title', n.title, 'body', n.body, 'author', private.member_name(n.created_by),
      'created_at', n.created_at) order by n.created_at desc, n.id), '[]')
    from (select * from public.notices x where x.society_id = p_society order by x.created_at desc, x.id limit 200) n);
end $$;

create function private.post_notice(p_society uuid, p_title text, p_body text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_seat uuid;
  v_title text := private.clean(p_title, 120, true);
  v_body text := private.clean(p_body, 4000, true);
begin
  perform private.lock_society(p_society);
  v_seat := private.need(p_society, 'NOTICE');
  -- double tap, as in create_event
  if exists (select 1 from public.notices n where n.society_id = p_society and n.created_by = v_seat and n.title = v_title and n.body = v_body
      and n.created_at > now() - interval '2 minutes') then
    return null;
  end if;
  insert into public.notices (society_id, title, body, created_by) values (p_society, v_title, v_body, v_seat);
  perform private.notify(array(select p from private.people(p_society) p where p <> auth.uid()), p_society, 'notice',
    jsonb_build_object('title', v_title, 'by', private.member_name(v_seat)));
  return null;
end $$;

-- Messages made by one action have the same time, so the type decides their order.
create function private.list_notifications(p_society uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.need(p_society, 'MEMBER');
  return (select coalesce(jsonb_agg(jsonb_build_object('id', n.id, 'society_id', n.society_id, 'type', n.type, 'params', n.params, 'read_at', n.read_at,
      'created_at', n.created_at) order by n.created_at desc, n.type, n.id), '[]')
    from (select * from public.notifications x where x.society_id = p_society and x.user_id = auth.uid() order by x.created_at desc, x.type, x.id limit 100) n);
end $$;

create function private.mark_notifications_read(p_society uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
begin
  update public.notifications n set read_at = now() where n.society_id = p_society and n.user_id = auth.uid() and n.read_at is null;
  return null;
end $$;

-- ---------------------------------------------------------------------------------------------
-- What the app calls. Argument names are the contract in src/lib/api.ts.
-- ---------------------------------------------------------------------------------------------

create function public.my_memberships() returns jsonb language sql stable set search_path = '' as $$ select private.my_memberships() $$;
create function public.my_lang() returns jsonb language sql stable set search_path = '' as $$ select private.my_lang() $$;
create function public.set_lang(p_lang text) returns jsonb language sql volatile set search_path = '' as $$ select private.set_lang(p_lang) $$;
create function public.set_show_phone(p_member uuid, p_show boolean) returns jsonb language sql volatile set search_path = '' as $$ select private.set_show_phone(p_member, p_show) $$;
create function public.delete_my_account() returns jsonb language sql volatile set search_path = '' as $$ select private.delete_my_account() $$;

create function public.create_society(p_name text, p_address text, p_city text, p_my_name text, p_flat text, p_phone text) returns jsonb
language sql volatile set search_path = '' as $$ select private.create_society(p_name, p_address, p_city, p_my_name, p_flat, p_phone) $$;
create function public.update_society(p_society uuid, p_name text, p_address text, p_city text, p_upi_id text, p_show_unpaid_names boolean, p_second_person_limit_paise bigint) returns jsonb
language sql volatile set search_path = '' as $$ select private.update_society(p_society, p_name, p_address, p_city, p_upi_id, p_show_unpaid_names, p_second_person_limit_paise) $$;
create function public.preview_invite(p_code text) returns jsonb language sql volatile set search_path = '' as $$ select private.preview_invite(p_code) $$;
create function public.claim_invite(p_code text) returns jsonb language sql volatile set search_path = '' as $$ select private.claim_invite(p_code) $$;
create function public.request_join(p_join_id text, p_name text, p_flat text, p_phone text) returns jsonb
language sql volatile set search_path = '' as $$ select private.request_join(p_join_id, p_name, p_flat, p_phone) $$;
create function public.list_join_requests(p_society uuid) returns jsonb language sql stable set search_path = '' as $$ select private.list_join_requests(p_society) $$;
create function public.decide_join_request(p_request uuid, p_approve boolean) returns jsonb language sql volatile set search_path = '' as $$ select private.decide_join_request(p_request, p_approve) $$;

create function public.list_members(p_society uuid) returns jsonb language sql stable set search_path = '' as $$ select private.list_members(p_society) $$;
create function public.add_member(p_society uuid, p_name text, p_flat text, p_phone text, p_role text, p_post_name text, p_no_app boolean) returns jsonb
language sql volatile set search_path = '' as $$ select private.add_member(p_society, p_name, p_flat, p_phone, p_role, p_post_name, p_no_app) $$;
create function public.update_member(p_member uuid, p_name text, p_flat text, p_phone text, p_role text, p_post_name text, p_no_app boolean) returns jsonb
language sql volatile set search_path = '' as $$ select private.update_member(p_member, p_name, p_flat, p_phone, p_role, p_post_name, p_no_app) $$;
create function public.issue_invite(p_member uuid) returns jsonb language sql volatile set search_path = '' as $$ select private.issue_invite(p_member) $$;
create function public.approve_powers(p_member uuid) returns jsonb language sql volatile set search_path = '' as $$ select private.approve_powers(p_member) $$;
create function public.unlink_member(p_member uuid) returns jsonb language sql volatile set search_path = '' as $$ select private.unlink_member(p_member) $$;
create function public.remove_member(p_member uuid) returns jsonb language sql volatile set search_path = '' as $$ select private.remove_member(p_member) $$;

create function public.list_events(p_society uuid) returns jsonb language sql stable set search_path = '' as $$ select private.list_events(p_society) $$;
create function public.create_event(p_society uuid, p_title text, p_details text, p_place text, p_starts_at timestamptz, p_visibility text, p_amount_paise bigint,
  p_due_on date, p_leftover_note text, p_excluded_flats uuid[]) returns jsonb
language sql volatile set search_path = '' as $$
  select private.create_event(p_society, p_title, p_details, p_place, p_starts_at, p_visibility, p_amount_paise, p_due_on, p_leftover_note, p_excluded_flats) $$;
create function public.update_event(p_event uuid, p_title text, p_details text, p_place text, p_starts_at timestamptz) returns jsonb
language sql volatile set search_path = '' as $$ select private.update_event(p_event, p_title, p_details, p_place, p_starts_at) $$;
create function public.cancel_event(p_event uuid) returns jsonb language sql volatile set search_path = '' as $$ select private.cancel_event(p_event) $$;
create function public.list_public_events() returns jsonb language sql stable set search_path = '' as $$ select private.list_public_events() $$;
create function public.join_public_event(p_event uuid, p_name text, p_people int) returns jsonb language sql volatile set search_path = '' as $$ select private.join_public_event(p_event, p_name, p_people) $$;
create function public.leave_public_event(p_event uuid) returns jsonb language sql volatile set search_path = '' as $$ select private.leave_public_event(p_event) $$;
create function public.list_guests(p_event uuid) returns jsonb language sql stable set search_path = '' as $$ select private.list_guests(p_event) $$;

create function public.create_dues(p_society uuid, p_title text, p_amount_paise bigint, p_due_on date, p_excluded_flats uuid[]) returns jsonb
language sql volatile set search_path = '' as $$ select private.create_dues(p_society, p_title, p_amount_paise, p_due_on, p_excluded_flats) $$;
create function public.list_collections(p_society uuid) returns jsonb language sql stable set search_path = '' as $$ select private.list_collections(p_society) $$;
create function public.list_charges(p_collection uuid) returns jsonb language sql stable set search_path = '' as $$ select private.list_charges(p_collection) $$;
create function public.set_included(p_charge uuid, p_included boolean) returns jsonb language sql volatile set search_path = '' as $$ select private.set_included(p_charge, p_included) $$;
create function public.change_amount(p_collection uuid, p_amount_paise bigint) returns jsonb language sql volatile set search_path = '' as $$ select private.change_amount(p_collection, p_amount_paise) $$;
create function public.cancel_collection(p_collection uuid) returns jsonb language sql volatile set search_path = '' as $$ select private.cancel_collection(p_collection) $$;

create function public.my_dues(p_society uuid) returns jsonb language sql stable set search_path = '' as $$ select private.my_dues(p_society) $$;
create function public.report_payment(p_charge uuid, p_method text, p_reference text) returns jsonb language sql volatile set search_path = '' as $$ select private.report_payment(p_charge, p_method, p_reference) $$;
create function public.confirm_payment(p_charge uuid, p_method text, p_reference text, p_request_id uuid) returns jsonb
language sql volatile set search_path = '' as $$ select private.confirm_payment(p_charge, p_method, p_reference, p_request_id) $$;
create function public.reject_payment(p_charge uuid) returns jsonb language sql volatile set search_path = '' as $$ select private.reject_payment(p_charge) $$;
create function public.dispute_payment(p_ledger uuid) returns jsonb language sql volatile set search_path = '' as $$ select private.dispute_payment(p_ledger) $$;
create function public.money_summary(p_society uuid, p_event uuid default null) returns jsonb language sql stable set search_path = '' as $$ select private.money_summary(p_society, p_event) $$;
create function public.list_money(p_society uuid, p_event uuid default null) returns jsonb language sql stable set search_path = '' as $$ select private.list_money(p_society, p_event) $$;
create function public.add_expense(p_society uuid, p_event uuid, p_amount_paise bigint, p_category text, p_note text, p_method text, p_happened_on date, p_photo_path text, p_request_id uuid) returns jsonb
language sql volatile set search_path = '' as $$ select private.add_expense(p_society, p_event, p_amount_paise, p_category, p_note, p_method, p_happened_on, p_photo_path, p_request_id) $$;
create function public.add_income(p_society uuid, p_event uuid, p_amount_paise bigint, p_category text, p_note text, p_method text, p_happened_on date, p_request_id uuid) returns jsonb
language sql volatile set search_path = '' as $$ select private.add_income(p_society, p_event, p_amount_paise, p_category, p_note, p_method, p_happened_on, p_request_id) $$;
create function public.list_expense_requests(p_society uuid) returns jsonb language sql stable set search_path = '' as $$ select private.list_expense_requests(p_society) $$;
create function public.decide_expense(p_expense uuid, p_approve boolean) returns jsonb language sql volatile set search_path = '' as $$ select private.decide_expense(p_expense, p_approve) $$;
create function public.reverse_entry(p_ledger uuid, p_reason text) returns jsonb language sql volatile set search_path = '' as $$ select private.reverse_entry(p_ledger, p_reason) $$;
create function public.save_month_check(p_society uuid, p_month date, p_bank_paise bigint, p_cash_paise bigint, p_photo_path text) returns jsonb
language sql volatile set search_path = '' as $$ select private.save_month_check(p_society, p_month, p_bank_paise, p_cash_paise, p_photo_path) $$;
create function public.list_month_checks(p_society uuid) returns jsonb language sql stable set search_path = '' as $$ select private.list_month_checks(p_society) $$;

create function public.list_notices(p_society uuid) returns jsonb language sql stable set search_path = '' as $$ select private.list_notices(p_society) $$;
create function public.post_notice(p_society uuid, p_title text, p_body text) returns jsonb language sql volatile set search_path = '' as $$ select private.post_notice(p_society, p_title, p_body) $$;
create function public.list_notifications(p_society uuid) returns jsonb language sql stable set search_path = '' as $$ select private.list_notifications(p_society) $$;
create function public.mark_notifications_read(p_society uuid) returns jsonb language sql volatile set search_path = '' as $$ select private.mark_notifications_read(p_society) $$;

-- ---------------------------------------------------------------------------------------------
-- Row level security: read-only policies. No table has a write policy: every change goes through a function.
-- ---------------------------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.societies enable row level security;
alter table public.flats enable row level security;
alter table public.members enable row level security;
alter table public.member_phones enable row level security;
alter table public.invites enable row level security;
alter table public.join_requests enable row level security;
alter table public.events enable row level security;
alter table public.public_events enable row level security;
alter table public.event_guests enable row level security;
alter table public.collections enable row level security;
alter table public.charges enable row level security;
alter table public.ledger_entries enable row level security;
alter table public.expense_requests enable row level security;
alter table public.month_checks enable row level security;
alter table public.notices enable row level security;
alter table public.notifications enable row level security;
alter table public.audit_log enable row level security;
alter table private.tries enable row level security;
alter table private.seat_history enable row level security;

create policy "own row" on public.profiles for select to authenticated using (user_id = (select auth.uid()));
create policy "members" on public.societies for select to authenticated using (id in (select private.my_societies()));
create policy "members" on public.flats for select to authenticated using (society_id in (select private.my_societies()));
create policy "members" on public.members for select to authenticated
  using (society_id in (select private.my_societies()) and (status = 'active' or society_id in (select private.my_societies_with('ADMIN'))));
create policy "admin, own or shown" on public.member_phones for select to authenticated using (private.can_see_phone(member_id));
-- public.invites: no policy and no grant.
create policy "admin or requester" on public.join_requests for select to authenticated
  using (user_id = (select auth.uid()) or society_id in (select private.my_societies_with('ADMIN')));
create policy "members" on public.events for select to authenticated using (society_id in (select private.my_societies()));
create policy "any signed-in user" on public.public_events for select to authenticated using ((select auth.uid()) is not null);
create policy "guest or host officer" on public.event_guests for select to authenticated
  using (user_id = (select auth.uid()) or event_id in (select private.my_guest_lists()));
create policy "members" on public.collections for select to authenticated using (society_id in (select private.my_societies()));
create policy "own flat, officers, or names shown" on public.charges for select to authenticated
  using (flat_id in (select private.my_flats())
    or society_id in (select private.my_societies_with('MONEY'))
    or society_id in (select private.my_named_societies())
    or collection_id in (select k.id from public.collections k where k.event_id in (select private.my_created_events())));
create policy "officers" on public.ledger_entries for select to authenticated
  using (society_id in (select private.my_societies_with('MONEY')) or event_id in (select private.my_created_events()));
create policy "officers" on public.expense_requests for select to authenticated
  using (society_id in (select private.my_societies_with('MONEY')) or event_id in (select private.my_created_events()));
create policy "members" on public.month_checks for select to authenticated using (society_id in (select private.my_societies()));
create policy "members" on public.notices for select to authenticated using (society_id in (select private.my_societies()));
create policy "own rows" on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy "admin" on public.audit_log for select to authenticated using (society_id in (select private.my_societies_with('ADMIN')));

-- ---------------------------------------------------------------------------------------------
-- Grants. A Supabase project may give new tables and functions to anon and authenticated by itself: take that back first.
-- ---------------------------------------------------------------------------------------------

revoke all on public.profiles, public.societies, public.flats, public.members, public.member_phones, public.invites, public.join_requests,
  public.events, public.public_events, public.event_guests, public.collections, public.charges, public.ledger_entries, public.expense_requests,
  public.month_checks, public.notices, public.notifications, public.audit_log from public, anon, authenticated;

grant select on public.profiles, public.societies, public.flats, public.member_phones, public.events, public.public_events, public.event_guests,
  public.collections, public.charges, public.ledger_entries, public.expense_requests, public.notices, public.notifications,
  public.audit_log to authenticated;
-- Not user_id: a login id is nobody else's business.
grant select (id, society_id, flat_id, full_name, role, post_name, no_app, show_phone, status, powers_approved, joined_at, created_at) on public.members to authenticated;
-- Not photo_path: list_month_checks gives it to those who may open the photo.
grant select (id, society_id, month, app_balance_paise, bank_paise, cash_paise, difference_paise, checked_by, created_at) on public.month_checks to authenticated;
-- Not society_id: it would tell the requester whether the society ID they typed is real.
grant select (id, typed_join_id, user_id, full_name, flat_label, phone, status, created_at) on public.join_requests to authenticated;

revoke update, delete, truncate on public.ledger_entries, public.month_checks, public.audit_log from service_role;

revoke all on all tables in schema private from public, anon, authenticated;
revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.my_societies(), private.my_societies_with(text), private.my_named_societies(), private.my_flats(), private.my_created_events(),
  private.my_guest_lists(), private.can_see_phone(uuid), private.can_read_proof(text, text), private.can_upload_proof(text) to authenticated;

-- Each public function of this file has a twin of the same name in private.
do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig, w.oid::regprocedure as twin from pg_catalog.pg_proc p join pg_catalog.pg_proc w on w.proname = p.proname
    where p.pronamespace = 'public'::regnamespace and w.pronamespace = 'private'::regnamespace
  loop
    execute format('revoke execute on function %s from public, anon', f.sig);
    execute format('grant execute on function %s, %s to authenticated', f.sig, f.twin);
  end loop;
end $$;

-- ---------------------------------------------------------------------------------------------
-- Private storage bucket for bill and passbook photos. No update or delete policy, so nobody can change a photo.
-- ---------------------------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('proofs', 'proofs', false, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy "proofs: read" on storage.objects for select to authenticated
  using (bucket_id = 'proofs' and private.can_read_proof(name, owner_id));
create policy "proofs: upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'proofs' and private.can_upload_proof(name));

notify pgrst, 'reload schema';

commit;

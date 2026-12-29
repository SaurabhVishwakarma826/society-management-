-- Run this once, after 0001_init.sql. It runs as one step: if anything fails, nothing is changed.
-- 1. A joining code no longer opens the society by itself. It only sends a request, which the chairman or co-chairman approves.
-- 2. The committee can block a person from the society. The chairman or co-chairman can undo it.
-- People who have already joined stay joined.

begin;

-- ---------------------------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------------------------

-- Set when the request came from a personal code: the seat the code was made for.
-- Not granted to clients, like society_id.
alter table public.join_requests add column member_id uuid references public.members (id) on delete cascade;
create index join_requests_member on public.join_requests (member_id) where member_id is not null;

-- One row for each seat the person held when they were blocked. The block itself is for the whole society.
create table private.blocks (
  id uuid primary key default gen_random_uuid(),
  society_id uuid not null references public.societies (id),
  user_id uuid not null references auth.users (id) on delete cascade,
  member_id uuid not null references public.members (id) on delete cascade,
  blocked_by uuid references public.members (id),
  created_at timestamptz not null default now(),
  unique (user_id, member_id)
);
create index blocks_society on private.blocks (society_id, user_id);
alter table private.blocks enable row level security;
revoke all on private.blocks from public, anon, authenticated;

alter table public.notifications drop constraint notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (type in ('notice', 'event', 'due', 'payment_confirmed',
  'payment_rejected', 'payment_reversed', 'join_request', 'joined', 'powers_needed', 'expense_waiting', 'payment_disputed', 'member_blocked'));

create or replace function private.roles_for(p_right text) returns text[] language sql immutable set search_path = '' as $$
  select case p_right
    when 'ADMIN'  then array['chairman', 'co_chairman']
    when 'NOTICE' then array['chairman', 'co_chairman', 'secretary']
    when 'EVENT'  then array['chairman', 'co_chairman', 'secretary', 'low_secretary']
    when 'MONEY'  then array['chairman', 'co_chairman', 'secretary', 'treasurer']
    when 'COMMITTEE' then array['chairman', 'co_chairman', 'secretary', 'low_secretary', 'treasurer']
  end
$$;

create function private.is_blocked(p_society uuid, p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.blocks b where b.society_id = p_society and b.user_id = p_user)
$$;

-- ---------------------------------------------------------------------------------------------
-- Joining
-- ---------------------------------------------------------------------------------------------

-- A request made with a code carries the listed name. It follows the list, so a deleted person's name does not stay behind.
create function private.rename_requests() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.join_requests j set full_name = new.full_name where j.member_id = new.id;
  return null;
end $$;
create trigger rename_requests after update of full_name on public.members
  for each row when (old.full_name is distinct from new.full_name) execute function private.rename_requests();

-- For a blocked person every code of that society looks like a wrong one.
create or replace function private.live_invite(p_code text) returns setof public.invites
language sql stable security definer set search_path = '' as $$
  select i.* from public.invites i join public.members m on m.id = i.member_id
  where i.code_hash = private.hash_code(p_code) and i.used_at is null and i.cancelled_at is null and i.expires_at > now()
    and m.status = 'active' and m.user_id is null and not private.is_blocked(m.society_id, auth.uid())
$$;

create or replace function private.claim_invite(p_code text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_user uuid := private.need_user();
  v_member uuid;
  v_society uuid;
  v_invite uuid;
  v_name text;
  v_flat text;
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
  select m.full_name, private.flat_label(m.flat_id) into v_name, v_flat from public.members m where m.id = v_member;
  -- "CODE:" can never be a typed society ID: tidy_code takes the hyphens out of those.
  insert into public.join_requests (society_id, typed_join_id, user_id, full_name, flat_label, member_id)
  values (v_society, 'CODE:' || v_member, v_user, v_name, v_flat, v_member)
  on conflict (user_id, typed_join_id) where status = 'waiting'
  do update set full_name = excluded.full_name, flat_label = excluded.flat_label, created_at = now();
  perform private.notify(array(select private.people_with(v_society, 'ADMIN')), v_society, 'join_request',
    jsonb_build_object('name', v_name, 'flat', v_flat));
  return jsonb_build_object('ok', true, 'waiting', true);
end $$;

create or replace function private.request_join(p_join_id text, p_name text, p_flat text, p_phone text) returns jsonb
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
  -- A blocked person's request is stored like one for an ID that does not exist: nobody sees it.
  select s.id into v_society from public.societies s where s.join_id = v_join and not private.is_blocked(s.id, v_user);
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

-- For a code: the name, flat, post and phone number are those the committee listed, so the chairman can call the real person.
-- The email is the one that was used to sign in. The account's own display name is left out: anybody can change theirs.
create or replace function private.list_join_requests(p_society uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.need(p_society, 'ADMIN');
  return (select coalesce(jsonb_agg(jsonb_build_object('id', j.id, 'full_name', coalesce(m.full_name, j.full_name),
      'flat_label', coalesce(private.flat_label(m.flat_id), j.flat_label), 'phone', case when m.id is null then j.phone else p.phone end,
      'created_at', j.created_at, 'via_code', m.id is not null, 'email', u.email, 'role', m.role, 'post_name', m.post_name)
      order by j.created_at, j.id), '[]')
    from public.join_requests j join auth.users u on u.id = j.user_id
    left join public.members m on m.id = j.member_id left join public.member_phones p on p.member_id = m.id
    where j.society_id = p_society and j.status = 'waiting');
end $$;

create or replace function private.decide_join_request(p_request uuid, p_approve boolean) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  j public.join_requests;
  m public.members;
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

  if j.member_id is not null then
    select * into m from public.members x where x.id = j.member_id and x.status = 'active' for update;
    if m.id is null then raise exception 'NOT_FOUND'; end if;
    if m.user_id is not null then raise exception 'ALREADY_JOINED'; end if;
    v_member := m.id;
    -- The same person may also have asked with the society ID. A code for a second home still waits for its own answer.
    update public.join_requests x set status = 'approved'
    where x.user_id = j.user_id and x.society_id = j.society_id and x.member_id is null and x.status = 'waiting';
  else
    v_flat := private.find_or_add_flat(j.society_id, j.flat_label);
    if exists (select 1 from public.members x where x.flat_id = v_flat and x.user_id = j.user_id and x.status = 'active') then
      raise exception 'ALREADY_JOINED';
    end if;
    -- If the admin had already listed this very person, use that seat instead of listing them twice.
    v_matches := array(select x.id from public.members x where x.flat_id = v_flat and x.status = 'active' and x.user_id is null
      and lower(x.full_name) = lower(j.full_name));
    if cardinality(v_matches) = 1 then
      v_member := v_matches[1];
    else
      insert into public.members (society_id, flat_id, full_name, role) values (j.society_id, v_flat, j.full_name, 'member') returning id into v_member;
    end if;
    if j.phone is not null then
      insert into public.member_phones (member_id, society_id, phone) values (v_member, j.society_id, j.phone) on conflict (member_id) do nothing;
    end if;
  end if;
  perform private.link_seat(v_member, j.user_id, v_seat);
  -- The seat is taken now, so nobody else can still be waiting for it.
  update public.join_requests x set status = 'rejected' where x.member_id = v_member and x.status = 'waiting';
  return null;
end $$;

-- The caller's own requests made with a code, newest per seat, so the app can say "waiting" or "not approved".
-- Requests made with a society ID are left out: showing the society's name would tell which IDs are real.
create function private.my_waiting() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'society_name', x.name, 'full_name', x.full_name, 'flat_label', x.flat_label, 'status', x.status)
    order by x.created_at desc, x.id), '[]')
  from (
    select distinct on (j.member_id) j.id, s.name, j.full_name, j.flat_label, j.status, j.created_at
    from public.join_requests j join public.societies s on s.id = j.society_id
    where j.user_id = auth.uid() and j.member_id is not null
    order by j.member_id, j.created_at desc, j.id
  ) x
  where x.status = 'waiting' or (x.status = 'rejected' and x.created_at > now() - interval '7 days')
$$;

-- ---------------------------------------------------------------------------------------------
-- Blocking
-- ---------------------------------------------------------------------------------------------

-- Any approved committee member may block an ordinary member. Only an admin may block someone who holds an approved post.
-- The person loses all their seats in this society at once. Names, flats and money records stay.
create function private.block_member(p_member uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  m public.members;
  x record;
  v_seat uuid;
begin
  select * into m from public.members y where y.id = p_member;
  perform private.need_visible(m.society_id);
  perform private.lock_society(m.society_id);
  v_seat := private.need(m.society_id, 'COMMITTEE');
  select * into m from public.members y where y.id = p_member and y.status = 'active' for update;
  if m.id is null then raise exception 'NOT_FOUND'; end if;
  if m.user_id is null then raise exception 'ALREADY_DONE'; end if;
  if m.user_id = auth.uid() then raise exception 'NOT_ALLOWED'; end if;
  if private.seat(m.society_id, 'ADMIN') is null and exists (select 1 from public.members y where y.society_id = m.society_id
      and y.user_id = m.user_id and y.status = 'active' and y.role <> 'member' and y.powers_approved) then
    raise exception 'NOT_ALLOWED';
  end if;

  for x in select y.id from public.members y where y.society_id = m.society_id and y.user_id = m.user_id and y.status = 'active' order by y.id loop
    insert into private.blocks (society_id, user_id, member_id, blocked_by) values (m.society_id, m.user_id, x.id, v_seat);
    update public.members y set user_id = null, joined_at = null, show_phone = false, powers_approved = (y.role = 'member') where y.id = x.id;
    perform private.audit(m.society_id, v_seat, 'blocked', x.id, null);
  end loop;
  update public.join_requests j set status = 'rejected' where j.society_id = m.society_id and j.user_id = m.user_id and j.status = 'waiting';
  perform private.forget_messages(m.society_id, m.user_id);
  perform private.notify(array(select p from private.people_with(m.society_id, 'ADMIN') p where p <> auth.uid()), m.society_id, 'member_blocked',
    jsonb_build_object('name', m.full_name, 'flat', private.flat_label(m.flat_id), 'by', private.member_name(v_seat)));
  return null;
end $$;

create function private.list_blocked(p_society uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.need(p_society, 'ADMIN');
  return (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'full_name', x.full_name, 'flat_label', x.flat_label, 'by_name', x.by_name,
      'created_at', x.created_at) order by x.created_at desc, x.id), '[]')
    from (
      select distinct on (b.user_id) b.id, m.full_name, private.flat_label(m.flat_id) as flat_label, private.member_name(b.blocked_by) as by_name, b.created_at
      from private.blocks b join public.members m on m.id = b.member_id
      where b.society_id = p_society order by b.user_id, b.id
    ) x);
end $$;

-- Lets the person back into each of their seats that is still free. A committee post must be approved again.
create function private.unblock_member(p_block uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  b private.blocks;
  x record;
  v_seat uuid;
begin
  select * into b from private.blocks y where y.id = p_block;
  perform private.need_visible(b.society_id);
  perform private.lock_society(b.society_id);
  v_seat := private.need(b.society_id, 'ADMIN');
  select * into b from private.blocks y where y.id = p_block for update;
  if b.id is null then raise exception 'NOT_FOUND'; end if;
  for x in
    select m.id from private.blocks y join public.members m on m.id = y.member_id
    where y.society_id = b.society_id and y.user_id = b.user_id and m.status = 'active' and m.user_id is null
      and not exists (select 1 from public.join_requests j where j.member_id = m.id and j.status = 'waiting')
    order by m.id
  loop
    perform private.link_seat(x.id, b.user_id, v_seat);
  end loop;
  delete from private.blocks y where y.society_id = b.society_id and y.user_id = b.user_id;
  perform private.audit(b.society_id, v_seat, 'unblocked', b.member_id, null);
  return null;
end $$;

-- ---------------------------------------------------------------------------------------------
-- What the app calls
-- ---------------------------------------------------------------------------------------------

create function public.my_waiting() returns jsonb language sql stable set search_path = '' as $$ select private.my_waiting() $$;
create function public.block_member(p_member uuid) returns jsonb language sql volatile set search_path = '' as $$ select private.block_member(p_member) $$;
create function public.list_blocked(p_society uuid) returns jsonb language sql stable set search_path = '' as $$ select private.list_blocked(p_society) $$;
create function public.unblock_member(p_block uuid) returns jsonb language sql volatile set search_path = '' as $$ select private.unblock_member(p_block) $$;

revoke execute on function private.is_blocked(uuid, uuid), private.rename_requests(), private.my_waiting(), private.block_member(uuid), private.list_blocked(uuid), private.unblock_member(uuid),
  public.my_waiting(), public.block_member(uuid), public.list_blocked(uuid), public.unblock_member(uuid) from public, anon, authenticated;
grant execute on function private.my_waiting(), private.block_member(uuid), private.list_blocked(uuid), private.unblock_member(uuid),
  public.my_waiting(), public.block_member(uuid), public.list_blocked(uuid), public.unblock_member(uuid) to authenticated;

notify pgrst, 'reload schema';

commit;

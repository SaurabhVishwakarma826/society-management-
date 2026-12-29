// A Postgres database in memory that looks like a new Supabase project, with every migration applied.
// createDb() stands alone. The rest is for the tests in this folder.
import { PGlite } from '@electric-sql/pglite';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');
export const migrations = () => Promise.all(['0001_init', '0002_approval_and_block'].map((name) => read(`../migrations/${name}.sql`)));
export const migrationSql = async () => (await migrations()).join('\n');
export const apiSource = () => read('../../src/lib/api.ts');
export const typesSource = () => read('../../src/lib/types.ts');

// Only what Supabase itself provides. "hosted_postgres" stands for the role that runs the SQL Editor there: it is NOT a
// superuser. The default privileges are the generous old ones, so the tests notice a missing revoke.
const SUPABASE_STUBS = `
  create role anon nologin noinherit;
  create role authenticated nologin noinherit;
  create role service_role nologin noinherit bypassrls;
  create role supabase_auth_admin nologin noinherit;
  create role supabase_storage_admin nologin noinherit;
  create role hosted_postgres nologin nosuperuser createdb createrole bypassrls;
  grant anon, authenticated, service_role to hosted_postgres;
  grant supabase_storage_admin to hosted_postgres;  -- hosted Supabase lets "postgres" make policies on storage.objects another way
  do $$ begin execute format('grant create on database %I to hosted_postgres', current_database()); end $$;
  grant all on schema public to hosted_postgres;
  grant usage on schema public to anon, authenticated, service_role;
  alter default privileges for role hosted_postgres in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges for role hosted_postgres in schema public grant all on functions to anon, authenticated, service_role;
  alter default privileges for role hosted_postgres in schema public grant all on sequences to anon, authenticated, service_role;

  create schema auth;
  create table auth.users (id uuid primary key, email text, created_at timestamptz default now());
  create function auth.uid() returns uuid language sql stable as $$
    select coalesce(nullif(current_setting('request.jwt.claim.sub', true), ''),
      nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid $$;
  grant usage on schema auth to anon, authenticated, service_role, hosted_postgres;
  grant all on auth.users to hosted_postgres;
  grant execute on function auth.uid() to public;

  create schema storage;
  create table storage.buckets (id text primary key, name text not null unique, public boolean default false, file_size_limit bigint,
    allowed_mime_types text[], created_at timestamptz default now());
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets (id), name text,
    owner uuid, owner_id text, metadata jsonb, created_at timestamptz default now(), unique (bucket_id, name));
  create function storage.foldername(name text) returns text[] language sql immutable as $$
    select (string_to_array(name, '/'))[1 : array_length(string_to_array(name, '/'), 1) - 1] $$;
  alter table storage.buckets enable row level security;
  alter table storage.objects enable row level security;
  alter table storage.buckets owner to supabase_storage_admin;
  alter table storage.objects owner to supabase_storage_admin;
  grant usage on schema storage to anon, authenticated, service_role, hosted_postgres, supabase_storage_admin;
  grant all on storage.buckets, storage.objects to anon, authenticated, service_role, hosted_postgres;
`;

/** A ready database. Queries on it run as superuser until you "set local role authenticated". */
export async function createDb(files) {
  const db = new PGlite();
  await db.exec(SUPABASE_STUBS);
  await db.exec('set role hosted_postgres');
  for (const sql of files ?? await migrations()) await db.exec(sql);
  await db.exec('reset role');
  return db;
}

export const OWNER = 'hosted_postgres';
export const uuid = () => randomUUID();
export const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
export const inDays = (n) => new Date(Date.now() + n * 86_400_000).toISOString();

/** Expects the call to be refused with exactly this code. */
export async function refused(code, promise) {
  await assert.rejects(promise, (e) => {
    assert.equal(e.message, code);
    return true;
  });
}

/** Expects Postgres itself to refuse: no privilege, or row level security. */
export async function forbidden(promise) {
  await assert.rejects(promise, (e) => {
    assert.match(e.message, /permission denied|row-level security/);
    return true;
  });
}

/**
 * A database plus ways to use it as a signed-in person. A "person" here is a login id, or null for anon.
 * rpc() copies what the Supabase API does: JSON arguments by name, own transaction, role from the token, and a
 * read-only transaction for functions marked stable.
 */
export async function createWorld() {
  const db = await createDb();
  const signatures = new Map();
  for (const f of (await db.query(`
    select p.proname as name, p.provolatile <> 'v' as read_only,
      array(select jsonb_build_array(a.name, format_type(a.type, null)) from unnest(p.proargnames, p.proargtypes::oid[]) with ordinality a(name, type, i)
        where a.name is not null order by a.i) as args
    from pg_proc p where p.pronamespace = 'public'::regnamespace`)).rows) signatures.set(f.name, f);

  const as = (person, work, readOnly = false) => db.transaction(async (tx) => {
    if (readOnly) await tx.exec('set transaction read only');
    await tx.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify(person ? { sub: person, role: 'authenticated' } : { role: 'anon' })]);
    await tx.exec(`set local role ${person ? 'authenticated' : 'anon'}`);
    return work(tx);
  });

  const w = {
    db,
    signatures,
    /** Superuser: only to prepare or inspect. */
    admin: async (sql, params) => (await db.query(sql, params)).rows,
    sql: (person, sql, params) => as(person, async (tx) => (await tx.query(sql, params)).rows),
    rpc: (person, name, args = {}) => {
      const f = signatures.get(name);
      assert.ok(f, `no function ${name}`);
      const given = Object.keys(args);
      const types = new Map(f.args.map((a) => (typeof a === 'string' ? JSON.parse(a) : a)));
      for (const g of given) assert.ok(types.has(g), `${name} has no argument ${g}`);
      const call = `public.${name}(${given.map((g) => `${g} => x.${g}`).join(', ')})`;
      return as(person, async (tx) => {
        const { rows } = given.length
          ? await tx.query(`select ${call} as r from json_to_record($1::json) as x(${given.map((g) => `${g} ${types.get(g)}`).join(', ')})`, [JSON.stringify(args)])
          : await tx.query(`select ${call} as r`);
        return rows[0].r;
      }, f.read_only);
    },
    /** A new login. */
    async person() {
      const id = uuid();
      await db.query('insert into auth.users (id) values ($1)', [id]);
      return id;
    },
    async society(options = {}) {
      const chairman = await w.person();
      const flat = options.flat ?? '101';
      const made = await w.rpc(chairman, 'create_society', {
        p_name: options.name ?? 'Shanti Nagar', p_address: null, p_city: 'Pune', p_my_name: options.chairman ?? 'Chairman', p_flat: flat, p_phone: options.phone ?? null,
      });
      const s = {
        id: made.society_id, join_id: made.join_id,
        chairman: { login: chairman, member_id: made.member_id, flat, flat_id: null },
        /** Lists a person. They have no login yet. */
        async list(a = {}) {
          const { member_id } = await w.rpc(chairman, 'add_member', {
            p_society: s.id, p_name: a.name ?? 'Person', p_flat: a.flat ?? '102', p_phone: a.phone ?? null, p_role: a.role ?? 'member', p_post_name: null, p_no_app: a.no_app ?? false,
          });
          return { member_id, flat: a.flat ?? '102', flat_id: await flatId(member_id) };
        },
        code: async (member_id, by = chairman) => (await w.rpc(by, 'issue_invite', { p_member: member_id })).code,
        /** The chairman says yes to whoever used the code of this seat. */
        async admit(member_id, yes = true, by = chairman) {
          const [r] = await w.admin(`select id from public.join_requests where member_id = $1 and status = 'waiting'`, [member_id]);
          await w.rpc(by, 'decide_join_request', { p_request: r.id, p_approve: yes });
        },
        /** Lists a person, sends a code, claims it, approves the request, and (unless approve is false) approves the powers. */
        async join(a = {}) {
          const m = await s.list(a);
          const login = a.login ?? await w.person();
          const claim = await w.rpc(login, 'claim_invite', { p_code: await s.code(m.member_id) });
          assert.equal(claim.ok, true);
          await s.admit(m.member_id);
          if ((a.role ?? 'member') !== 'member' && a.approve !== false) await w.rpc(chairman, 'approve_powers', { p_member: m.member_id });
          return { ...m, login };
        },
        settings: (change = {}, by = chairman) => w.rpc(by, 'update_society', {
          p_society: s.id, p_name: options.name ?? 'Shanti Nagar', p_address: null, p_city: 'Pune', p_upi_id: null, p_show_unpaid_names: false, p_second_person_limit_paise: 500000, ...change,
        }),
        dues: async (by = chairman, a = {}) => (await w.rpc(by, 'create_dues', {
          p_society: s.id, p_title: `Maintenance ${uuid().slice(0, 6)}`, p_amount_paise: 50000, p_due_on: null, p_excluded_flats: [], ...a,
        })).collection_id,
        async event(by = chairman, a = {}) {
          const { event_id } = await w.rpc(by, 'create_event', {
            p_society: s.id, p_title: `Festival ${uuid().slice(0, 6)}`, p_details: null, p_place: null, p_starts_at: inDays(10), p_visibility: 'society', p_amount_paise: null,
            p_due_on: null, p_leftover_note: null, p_excluded_flats: [], ...a,
          });
          const [k] = await w.admin('select id from public.collections where event_id = $1', [event_id]);
          return { id: event_id, collection_id: k?.id ?? null };
        },
        charge: async (collection_id, member) => (await w.admin(
          'select c.* from public.charges c join public.members m on m.flat_id = c.flat_id where c.collection_id = $1 and m.id = $2', [collection_id, member.member_id]))[0],
        confirm: (by, charge_id, request_id = uuid()) => w.rpc(by, 'confirm_payment', { p_charge: charge_id, p_method: 'cash', p_reference: null, p_request_id: request_id }),
        spend: (by, a = {}) => w.rpc(by, 'add_expense', {
          p_society: s.id, p_event: null, p_amount_paise: 10000, p_category: 'repair', p_note: null, p_method: 'cash', p_happened_on: today(), p_photo_path: null, p_request_id: uuid(), ...a,
        }),
        earn: (by, a = {}) => w.rpc(by, 'add_income', {
          p_society: s.id, p_event: null, p_amount_paise: 10000, p_category: 'donation', p_note: null, p_method: 'cash', p_happened_on: today(), p_request_id: uuid(), ...a,
        }),
        totals: async (collection_id, by = chairman) => (await w.rpc(by, 'list_collections', { p_society: s.id })).find((k) => k.collection_id === collection_id),
        summary: (by = chairman, event = null) => w.rpc(by, 'money_summary', { p_society: s.id, p_event: event }),
        money: (by = chairman, event = null) => w.rpc(by, 'list_money', { p_society: s.id, p_event: event }),
        ledger: () => w.admin('select * from public.ledger_entries where society_id = $1 order by entry_no', [s.id]),
        inbox: async (login) => (await w.admin('select type, params from public.notifications where user_id = $1 and society_id = $2 order by created_at', [login, s.id])),
      };
      s.chairman.flat_id = await flatId(made.member_id);
      return s;
    },
    /** One person of every role, all approved, each in their own flat. */
    async fullSociety(options = {}) {
      const s = await w.society(options);
      const roles = ['co_chairman', 'secretary', 'low_secretary', 'treasurer', 'member'];
      const p = { chairman: s.chairman };
      for (const [i, role] of roles.entries()) p[role] = await s.join({ role, name: `The ${role}`, flat: `20${i + 1}` });
      p.neighbour = await s.join({ name: 'The neighbour', flat: '301' });
      return Object.assign(s, { p });
    },
    close: () => db.close(),
  };
  const flatId = async (member_id) => (await w.admin('select flat_id from public.members where id = $1', [member_id]))[0].flat_id;
  return w;
}

// supabase/cleanup/*.sql: the owner runs these by hand, once, to clear test data before real members join.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, test } from 'node:test';
import { createWorld, OWNER, refused, today, uuid } from './helpers.mjs';

const file = (name) => readFile(new URL(`../cleanup/${name}.sql`, import.meta.url), 'utf8');
let w, show, clear, a;
before(async () => {
  [w, show, clear] = await Promise.all([createWorld(), file('1_show_everything'), file('2_clear_everything')]);
  // Hosted Supabase refuses to delete photos with SQL.
  await w.db.exec(`
    create function storage.protect_delete() returns trigger language plpgsql as $$ begin raise exception 'Direct deletion from storage tables is not allowed.'; end $$;
    create trigger protect_objects_delete before delete on storage.objects for each statement execute function storage.protect_delete();
    create trigger protect_buckets_delete before delete on storage.buckets for each statement execute function storage.protect_delete();`);
  a = await fill();
});
after(() => w.close());

/** Runs a file the way the SQL Editor does: as a role that is not a superuser. Returns the last result. */
async function run(sql) {
  await w.db.exec(`set role ${OWNER}`);
  try {
    return (await w.db.exec(sql)).at(-1).rows;
  } catch (e) {
    await w.db.exec('rollback');
    throw e;
  } finally {
    await w.db.exec('reset role');
  }
}
const typed = (n) => {
  const out = clear.replace('constant int := -1;', `constant int := ${n};`);
  assert.notEqual(out, clear);
  return out;
};
const tables = async () => (await w.admin(`select oid::regclass::text as t from pg_class where relkind in ('r', 'p') and relnamespace in ('public'::regnamespace, 'private'::regnamespace) order by 1`)).map((x) => x.t);
const counts = async () => Object.fromEntries(await Promise.all((await tables()).map(async (t) => [t, (await w.admin(`select count(*)::int as n from ${t}`))[0].n])));
const accounts = async () => (await w.admin('select count(*)::int as n from auth.users'))[0].n;
/** Everything that is not data: columns, triggers and whether they are on, policies, functions and grants. */
const shape = () => w.admin(`
  select 'trigger' as k, tgrelid::regclass || ' ' || tgname || ' ' || tgenabled::text as v from pg_trigger where not tgisinternal
  union all select 'policy', polrelid::regclass || ' ' || polname from pg_policy
  union all select 'function', oid::regprocedure || ' ' || coalesce(proacl::text, '') from pg_proc where pronamespace in ('public'::regnamespace, 'private'::regnamespace)
  union all select 'table', oid::regclass || ' ' || relrowsecurity || ' ' || coalesce(relacl::text, '') from pg_class where relnamespace in ('public'::regnamespace, 'private'::regnamespace)
  union all select 'bucket', id || ' ' || public from storage.buckets order by 1, 2`);

/** At least one row in every table. */
async function fill() {
  const s = await w.fullSociety({ name: 'Test society', phone: '9000000001' });
  const boss = s.p.chairman.login;
  const dues = await s.dues();
  await s.confirm(boss, (await s.charge(dues, s.p.member)).id);
  const photo = `${s.id}/${uuid()}.jpg`;
  await w.sql(s.p.treasurer.login, `insert into storage.objects (bucket_id, name, owner_id) values ('proofs', $1, $2)`, [photo, s.p.treasurer.login]);
  await s.spend(s.p.treasurer.login, { p_photo_path: photo });
  await s.spend(s.p.treasurer.login, { p_amount_paise: 900000 });
  await w.rpc(boss, 'save_month_check', { p_society: s.id, p_month: `${today().slice(0, 7)}-01`, p_bank_paise: 1000, p_cash_paise: 0, p_photo_path: null });
  await w.rpc(boss, 'post_notice', { p_society: s.id, p_title: 'Water', p_body: 'No water today' });
  const open = await s.event(boss, { p_visibility: 'open' });
  const guest = await w.person();
  await w.rpc(guest, 'join_public_event', { p_event: open.id, p_name: 'Guest', p_people: 2 });
  await w.rpc(guest, 'claim_invite', { p_code: 'WRONGCDE' });
  await w.rpc(guest, 'set_lang', { p_lang: 'mr' });
  await w.rpc(boss, 'block_member', { p_member: s.p.neighbour.member_id });
  return s;
}

test('the test really fills every table', async () => {
  assert.deepEqual(Object.entries(await counts()).filter(([, n]) => !n), []);
});

test('step 1 lists every society and account and changes nothing', async () => {
  const before = await counts();
  const rows = await run(show);
  assert.equal(rows.find((r) => r.what === 'ACCOUNTS').name, String(await accounts()));
  assert.equal(rows.find((r) => r.what === 'PHOTOS').name, '1');
  assert.equal(rows.filter((r) => r.what === 'account').length, await accounts());
  assert.deepEqual(rows.filter((r) => r.what === 'society').map((r) => r.name), ['Test society']);
  assert.deepEqual(await counts(), before);
});

test('step 2 deletes nothing as delivered, or with a wrong number', async () => {
  const [before, people, form] = [await counts(), await accounts(), await shape()];
  for (const sql of [clear, typed(0), typed(people - 1), typed(people + 1)]) await assert.rejects(run(sql), /Nothing was deleted/);
  assert.deepEqual([await counts(), await accounts(), await shape()], [before, people, form]);
});

test('a failure in the last step brings everything back, with its protection', async () => {
  const [before, people, form] = [await counts(), await accounts(), await shape()];
  await w.db.exec(`create function public.boom() returns trigger language plpgsql as $$ begin raise exception 'boom'; end $$;
    create trigger boom before delete on auth.users for each statement execute function public.boom();`);
  await assert.rejects(run(typed(people)), /boom/);
  await w.db.exec('drop trigger boom on auth.users; drop function public.boom();');
  assert.deepEqual([await counts(), await accounts(), await shape()], [before, people, form]);
});

test('step 2 empties every table and account, leaves photos alone, and keeps rules and protection', async () => {
  const form = await shape();
  const [left] = await run(typed(await accounts()));
  assert.deepEqual(Object.values(left).map(Number), [0, 0, 1]);
  assert.deepEqual(Object.entries(await counts()).filter(([, n]) => n), []);
  assert.equal(await accounts(), 0);
  assert.deepEqual(await shape(), form);
  await refused('NOT_ALLOWED', w.db.exec('truncate public.ledger_entries cascade'));
});

test('afterwards a phone that is still signed in sees nothing, and new people can start again', async () => {
  const old = a.p.treasurer.login;
  for (const [f, args] of [['list_members', { p_society: a.id }], ['money_summary', { p_society: a.id, p_event: null }]]) await refused('NOT_ALLOWED', w.rpc(old, f, args));
  assert.deepEqual(await w.rpc(old, 'my_memberships'), []);
  assert.deepEqual(await w.sql(old, 'select name from storage.objects'), []);
  const s = await w.fullSociety({ name: 'Real society' });
  const id = (await s.charge(await s.dues(), s.p.member)).id;
  await s.confirm(s.p.treasurer.login, id);
  assert.equal((await s.ledger()).length, 1);
  assert.equal((await s.ledger())[0].entry_no, 1);
  await refused('NOT_ALLOWED', w.admin('delete from public.ledger_entries'));
});

// The database against src/lib/api.ts and src/lib/types.ts, and the locks on every door.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { OWNER, apiSource, createWorld, forbidden, inDays, migrations, migrationSql, today, typesSource, uuid } from './helpers.mjs';

let w, api, types;
before(async () => {
  w = await createWorld();
  api = parseApi(await apiSource());
  types = parseTypes(await typesSource());
});
after(() => w.close());

/** { functionName: [argument names] } from every rpc<...>('name', args) call. */
function parseApi(source) {
  const found = {};
  // each entry of the api object: "name: (args) => rpc<R>('sql_name', args)"
  for (const m of source.matchAll(/^ {2}\w+: \(([\s\S]*?)\) =>\s*rpc<[\s\S]*?>\('(\w+)'(?:, (\w+|\{[^}]*\}))?\)/gm)) {
    const [, params, name, passed] = m;
    if (!passed) found[name] = [];
    else if (passed.startsWith('{')) found[name] = passed.match(/p_\w+/g);
    else found[name] = [...params.matchAll(/(p_\w+)\??:/g)].map((x) => x[1]);
  }
  return found;
}

/** { InterfaceName: { key: optional } } */
function parseTypes(source) {
  const found = {};
  for (const [, name, body] of source.matchAll(/export interface (\w+) \{([\s\S]*?)\n?\}/g)) {
    found[name] = Object.fromEntries([...body.matchAll(/(\w+)(\??):/g)].map((x) => [x[1], x[2] === '?']));
  }
  return found;
}

test('every function in api.ts exists with exactly those argument names, and nothing else is callable', () => {
  const callsInFile = 'my_memberships list_notifications mark_notifications_read'.split(' ');
  for (const name of callsInFile) assert.ok(api[name], `the parser lost ${name}`);
  assert.equal(Object.keys(api).length, 55);
  const inDatabase = Object.fromEntries([...w.signatures.values()].map((f) => [f.name, f.args.map((a) => (typeof a === 'string' ? JSON.parse(a) : a)[0]).sort()]));
  const inApi = Object.fromEntries(Object.entries(api).map(([name, args]) => [name, [...args].sort()]));
  assert.deepEqual(inDatabase, inApi);
});

test('the parser itself finds every rpc call in the file', async () => {
  const calls = [...(await apiSource()).matchAll(/rpc<[^\n]*?>\('(\w+)'/g)].map((m) => m[1]);
  assert.deepEqual([...new Set(calls)].sort(), Object.keys(api).sort());
});

test('results have exactly the fields of types.ts', async () => {
  const s = await w.fullSociety({ name: 'Shapes' });
  const { member, treasurer, secretary } = s.p;
  const shape = (name, value) => {
    assert.ok(value, `nothing to compare with ${name}`);
    const allowed = types[name];
    for (const key of Object.keys(value)) assert.ok(key in allowed, `${name} has no ${key}`);
    for (const [key, optional] of Object.entries(allowed)) assert.ok(optional || key in value, `${name} misses ${key}`);
  };

  const [seat] = await w.rpc(member.login, 'my_memberships');
  shape('Membership', seat);
  shape('Society', seat.society);
  shape('Member', (await w.rpc(member.login, 'list_members', { p_society: s.id }))[0]);

  const listed = await s.list({ name: 'Newcomer', flat: '401' });
  const issued = await w.rpc(s.chairman.login, 'issue_invite', { p_member: listed.member_id });
  shape('IssuedCode', issued);
  assert.match(issued.code, /^[A-HJKMNP-Z2-9]{8}$/);
  const newcomer = await w.person();
  shape('InvitePreview', await w.rpc(newcomer, 'preview_invite', { p_code: issued.code }));
  shape('InvitePreview', await w.rpc(newcomer, 'preview_invite', { p_code: 'WRONG' }));
  shape('ClaimResult', await w.rpc(newcomer, 'claim_invite', { p_code: issued.code }));
  shape('WaitingRequest', (await w.rpc(newcomer, 'my_waiting'))[0]);
  shape('JoinRequest', (await w.rpc(s.chairman.login, 'list_join_requests', { p_society: s.id }))[0]);
  await s.admit(listed.member_id);
  await w.rpc(s.chairman.login, 'block_member', { p_member: listed.member_id });
  shape('BlockedPerson', (await w.rpc(s.chairman.login, 'list_blocked', { p_society: s.id }))[0]);

  await w.rpc(await w.person(), 'request_join', { p_join_id: s.join_id, p_name: 'Asker', p_flat: '9', p_phone: '9876543210' });
  shape('JoinRequest', (await w.rpc(s.chairman.login, 'list_join_requests', { p_society: s.id }))[0]);

  const e = await s.event(secretary.login, { p_visibility: 'open', p_amount_paise: 50000 });
  shape('SocietyEvent', (await w.rpc(member.login, 'list_events', { p_society: s.id }))[0]);
  const guest = await w.person();
  await w.rpc(guest, 'join_public_event', { p_event: e.id, p_name: 'Guest', p_people: 3 });
  const [open] = await w.rpc(guest, 'list_public_events');
  shape('PublicEvent', open);
  assert.equal(open.my_people_count, 3);
  shape('EventGuest', (await w.rpc(secretary.login, 'list_guests', { p_event: e.id }))[0]);

  const charge = await s.charge(e.collection_id, member);
  await s.confirm(treasurer.login, charge.id);
  shape('MyDue', (await w.rpc(member.login, 'my_dues', { p_society: s.id }))[0]);
  shape('CollectionTotals', await s.totals(e.collection_id));
  shape('Charge', (await w.rpc(treasurer.login, 'list_charges', { p_collection: e.collection_id }))[0]);
  shape('MoneySummary', await s.summary(member.login));
  shape('MoneyRow', (await s.money(member.login))[0]);
  shape('MoneyRow', (await s.money(treasurer.login))[0]);

  await s.spend(treasurer.login, { p_amount_paise: 600000 });
  shape('ExpenseRequest', (await w.rpc(secretary.login, 'list_expense_requests', { p_society: s.id }))[0]);
  shape('MonthCheck', await w.rpc(treasurer.login, 'save_month_check', { p_society: s.id, p_month: `${today().slice(0, 7)}-01`, p_bank_paise: 1, p_cash_paise: 2, p_photo_path: null }));
  shape('MonthCheck', (await w.rpc(member.login, 'list_month_checks', { p_society: s.id }))[0]);
  await w.rpc(secretary.login, 'post_notice', { p_society: s.id, p_title: 'Water', p_body: 'No water today' });
  shape('Notice', (await w.rpc(member.login, 'list_notices', { p_society: s.id }))[0]);
  shape('AppNotification', (await w.rpc(member.login, 'list_notifications', { p_society: s.id }))[0]);
});

test('row level security is on for every table, and no policy lets anybody write', async () => {
  const tables = await w.admin(`select relnamespace::regnamespace::text as s, relname, relrowsecurity from pg_class
    where relkind in ('r', 'p') and relnamespace in ('public'::regnamespace, 'private'::regnamespace)`);
  assert.equal(tables.filter((t) => t.s === 'public').length, 18);
  assert.deepEqual(tables.filter((t) => !t.relrowsecurity), []);
  const policies = await w.admin(`select schemaname, tablename, cmd, roles::text from pg_policies`);
  assert.deepEqual(policies.filter((p) => p.schemaname === 'public' && (p.cmd !== 'SELECT' || p.roles !== '{authenticated}')), []);
  assert.deepEqual(policies.filter((p) => p.schemaname === 'storage').map((p) => p.cmd).sort(), ['INSERT', 'SELECT']);
});

test('nobody but the owner has a write privilege; anon has nothing at all', async () => {
  const rows = await w.admin(`
    select r.role, c.relname, p.privilege from pg_class c, unnest(array['anon', 'authenticated']) r(role),
      unnest(array['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER']) p(privilege)
    where c.relkind = 'r' and c.relnamespace in ('public'::regnamespace, 'private'::regnamespace) and has_table_privilege(r.role, c.oid, p.privilege)`);
  assert.deepEqual(rows.filter((r) => r.role === 'anon' || r.privilege !== 'SELECT'), []);
  const columns = await w.admin(`
    select c.relname, a.attname, r.role from pg_class c join pg_attribute a on a.attrelid = c.oid and a.attnum > 0, unnest(array['anon', 'authenticated']) r(role)
    where c.relkind = 'r' and c.relnamespace in ('public'::regnamespace, 'private'::regnamespace)
      and (has_column_privilege(r.role, c.oid, a.attnum, 'INSERT') or has_column_privilege(r.role, c.oid, a.attnum, 'UPDATE') or (r.role = 'anon' and has_column_privilege(r.role, c.oid, a.attnum, 'SELECT')))`);
  assert.deepEqual(columns, []);
  assert.deepEqual(rows.filter((r) => ['invites', 'tries', 'seat_history', 'members', 'join_requests', 'month_checks'].includes(r.relname)), []);
});

test('function privileges: anon runs none, signed-in people only the api, its twins and the policy helpers', async () => {
  const rows = await w.admin(`
    select n.nspname as s, p.proname, has_function_privilege('anon', p.oid, 'EXECUTE') as anon, has_function_privilege('authenticated', p.oid, 'EXECUTE') as signed_in,
      p.prosecdef, p.proconfig::text as config, pg_get_userbyid(p.proowner) as owner
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname in ('public', 'private')`);
  assert.deepEqual(rows.filter((r) => r.anon), []);
  assert.deepEqual(rows.filter((r) => r.config !== '{"search_path=\\"\\""}'), [], 'every function pins search_path');
  assert.deepEqual(rows.filter((r) => r.owner !== OWNER), []);
  assert.deepEqual(rows.filter((r) => r.s === 'public' && (r.prosecdef || !r.signed_in)), [], 'wrappers are security invoker');
  const policyHelpers = ['my_societies', 'my_societies_with', 'my_named_societies', 'my_flats', 'my_created_events', 'my_guest_lists', 'can_see_phone', 'can_read_proof', 'can_upload_proof'];
  assert.deepEqual(rows.filter((r) => r.s === 'private' && r.signed_in).map((r) => r.proname).sort(), [...Object.keys(api), ...policyHelpers].sort());
});

test('inner helpers refuse a direct call', async () => {
  const s = await w.society();
  const chairman = s.chairman.login;
  await forbidden(w.sql(chairman, 'select private.notify(array[$1::uuid], $2, $3, $4)', [chairman, s.id, 'notice', {}]));
  await forbidden(w.sql(chairman, 'select private.link_seat($1, $2, $1)', [s.chairman.member_id, chairman]));
  await forbidden(w.sql(chairman, 'select private.random_code()'));
  await forbidden(w.sql(chairman, 'select * from private.live_invite($1)', ['ABCDEFGH']));
  await forbidden(w.sql(chairman, 'select * from private.tries'));
  await forbidden(w.sql(chairman, 'select * from public.invites'));
});

test('a function and its wrapper agree on volatility, and none that writes is marked stable', async () => {
  // The API runs stable functions in a read-only transaction. The tests do the same, so a wrong label also fails elsewhere.
  const rows = await w.admin(`select a.proname from pg_proc a join pg_proc b on b.proname = a.proname
    where a.pronamespace = 'public'::regnamespace and b.pronamespace = 'private'::regnamespace and a.provolatile <> b.provolatile`);
  assert.deepEqual(rows, []);
  const stable = [...w.signatures.values()].filter((f) => f.read_only).map((f) => f.name);
  assert.deepEqual(stable.filter((n) => !/^(list_|my_|money_summary)/.test(n)), []);
});

test('every function that changes members, dues or money locks the society before it decides', async () => {
  const locking = ['create_event', 'create_dues', 'add_member', 'update_society', 'add_expense', 'add_income', 'decide_expense', 'decide_join_request', 'reverse_entry', 'report_payment',
    'dispute_payment', 'save_month_check', 'post_notice', 'claim_invite', 'delete_my_account', 'block_member', 'unblock_member', 'lock_member', 'lock_event', 'lock_charge', 'lock_collection'];
  const viaHelper = ['update_member', 'issue_invite', 'approve_powers', 'unlink_member', 'remove_member', 'update_event', 'cancel_event', 'set_included', 'confirm_payment', 'reject_payment', 'change_amount', 'cancel_collection'];
  const source = Object.fromEntries((await w.admin(`select proname, prosrc from pg_proc where pronamespace = 'private'::regnamespace`)).map((r) => [r.proname, r.prosrc]));
  for (const name of locking) {
    const at = source[name].indexOf('private.lock_society(');
    assert.ok(at > 0, `${name} does not lock`);
    for (const word of ['private.next_entry_no(', 'insert into', 'private.guard_last_admin(', "'ALREADY_DONE'"]) {
      const use = source[name].indexOf(word);
      assert.ok(use === -1 || name === 'claim_invite' || use > at, `${name} uses ${word} before the lock`);
    }
  }
  for (const name of viaHelper) assert.match(source[name], /declare\s+\w+ public\.\w+ := private\.lock_(member|event|charge|collection)\(/, name);
  // Only these write without the lock: they touch nothing but the caller's own rows.
  const free = ['set_lang', 'set_show_phone', 'create_society', 'preview_invite', 'request_join', 'join_public_event', 'leave_public_event', 'mark_notifications_read'];
  const writers = [...w.signatures.values()].filter((f) => !f.read_only).map((f) => f.name);
  assert.deepEqual(writers.filter((n) => !locking.includes(n) && !viaHelper.includes(n)).sort(), free.sort());
});

test('only the agreed error codes are raised', async () => {
  const known = (await typesSource()).split('export type ErrorCode')[1].match(/'(\w+)'/g).map((x) => x.slice(1, -1));
  const raised = [...(await migrationSql()).matchAll(/raise exception '([^']*)'/g)].map((m) => m[1]);
  assert.ok(raised.length > 30);
  assert.deepEqual(raised.filter((c) => !known.includes(c)), []);
});

test('each migration is one transaction and keeps off what hosted Supabase forbids', async () => {
  for (const file of await migrations()) {
  const sql = file.replace(/--.*$/gm, '').trim();
  assert.ok(sql.startsWith('begin;') && sql.endsWith('commit;'));
  const bad = sql.match(/create extension|alter table (storage|auth)\.|create (table|function|index) (storage|auth)\.|create trigger [^;]* on (storage|auth)\.|superuser/i);
  assert.equal(bad?.[0], undefined);
  }
});

test('direct writes to every table are refused for a member, an admin and anon', async () => {
  const s = await w.fullSociety({ name: 'Writes' });
  const tables = await w.admin(`select relname from pg_class where relkind = 'r' and relnamespace = 'public'::regnamespace`);
  for (const { relname } of tables) {
    for (const person of [s.p.member.login, s.chairman.login, null]) {
      await forbidden(w.sql(person, `insert into public.${relname} default values`));
      await forbidden(w.sql(person, `delete from public.${relname}`));
      await forbidden(w.sql(person, `truncate public.${relname} cascade`));
      const [{ attname }] = await w.admin(`select attname from pg_attribute where attrelid = $1::regclass and attnum = 1`, [`public.${relname}`]);
      await forbidden(w.sql(person, `update public.${relname} set ${attname} = ${attname}`));
    }
  }
});

test('events and dues: a repeated tap makes one event and one collection', async () => {
  const s = await w.fullSociety({ name: 'Taps' });
  const starts = inDays(5);
  const event = { p_title: 'Holi', p_starts_at: starts, p_amount_paise: 50000 };
  assert.equal((await s.event(s.chairman.login, event)).id, (await s.event(s.chairman.login, event)).id);
  assert.equal(await s.dues(s.chairman.login, { p_title: 'June' }), await s.dues(s.chairman.login, { p_title: 'June' }));
  assert.notEqual(await s.dues(s.chairman.login, { p_title: 'June' }), await s.dues(s.chairman.login, { p_title: 'July' }));
  const notice = { p_society: s.id, p_title: 'Lift', p_body: `Closed ${uuid()}` };
  await w.rpc(s.chairman.login, 'post_notice', notice);
  await w.rpc(s.chairman.login, 'post_notice', notice);
  assert.equal((await w.rpc(s.chairman.login, 'list_notices', { p_society: s.id })).length, 1);
  assert.equal((await s.inbox(s.p.member.login)).filter((n) => n.type === 'notice').length, 1);
});

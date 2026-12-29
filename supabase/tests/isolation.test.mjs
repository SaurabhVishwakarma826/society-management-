// Rule 2: nobody from society B, no stranger and no anonymous caller reads or changes anything of society A.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createWorld, forbidden, inDays, refused, today, uuid } from './helpers.mjs';

let w, a, b, x;
before(async () => {
  w = await createWorld();
  a = await w.fullSociety({ name: 'Society A' });
  b = await w.fullSociety({ name: 'Society B' });
  // Something of everything in A.
  x = {};
  x.event = await a.event(a.p.secretary.login, { p_amount_paise: 50000, p_leftover_note: 'SECRET-A leftover' });
  x.open = await a.event(a.p.secretary.login, { p_visibility: 'open', p_amount_paise: 70000, p_leftover_note: 'SECRET-A leftover' });
  x.dues = await a.dues(a.p.treasurer.login);
  x.charge = await a.charge(x.dues, a.p.member);
  x.waiting = await a.charge(x.dues, a.p.neighbour);
  await a.confirm(a.p.treasurer.login, x.charge.id);
  await w.rpc(a.p.neighbour.login, 'report_payment', { p_charge: x.waiting.id, p_method: 'upi', p_reference: 'SECRET-A ref' });
  x.photo = `${a.id}/${uuid()}.jpg`;
  await w.sql(a.p.treasurer.login, `insert into storage.objects (bucket_id, name, owner_id) values ('proofs', $1, $2)`, [x.photo, a.p.treasurer.login]);
  await a.spend(a.p.treasurer.login, { p_note: 'SECRET-A', p_photo_path: x.photo });
  await a.spend(a.p.treasurer.login, { p_note: 'SECRET-A', p_amount_paise: 900000 });
  await w.rpc(a.p.secretary.login, 'post_notice', { p_society: a.id, p_title: 'SECRET-A', p_body: 'SECRET-A' });
  await w.rpc(a.p.treasurer.login, 'save_month_check', { p_society: a.id, p_month: `${today().slice(0, 7)}-01`, p_bank_paise: 1, p_cash_paise: 1, p_photo_path: x.photo });
  await w.rpc(await w.person(), 'request_join', { p_join_id: a.join_id, p_name: 'SECRET-A asker', p_flat: '1', p_phone: null });
  x.request = (await w.rpc(a.chairman.login, 'list_join_requests', { p_society: a.id }))[0].id;
  x.expense = (await w.rpc(a.chairman.login, 'list_expense_requests', { p_society: a.id }))[0].id;
  x.ledger = (await a.ledger())[0].id;
  x.listed = await a.list({ name: 'SECRET-A listed', flat: '999' });
  await a.code(x.listed.member_id);
  await w.rpc(a.chairman.login, 'block_member', { p_member: (await a.join({ name: 'SECRET-A blocked', flat: '998' })).member_id });
  x.block = (await w.rpc(a.chairman.login, 'list_blocked', { p_society: a.id }))[0].id;
});
after(() => w.close());

// One call of every function that names something of society A, or of nobody.
const calls = () => {
  const p_society = a.id;
  const p_event = x.event.id;
  const person = { p_name: 'Hacker', p_flat: '1', p_phone: null, p_role: 'chairman', p_post_name: null, p_no_app: false };
  const money = { p_amount_paise: 100, p_note: null, p_method: 'cash', p_happened_on: today(), p_request_id: uuid() };
  const event = { p_title: 'Hacked', p_details: null, p_place: null, p_starts_at: inDays(3) };
  return {
    set_show_phone: { p_member: a.p.member.member_id, p_show: true },
    update_society: { p_society, p_name: 'Hacked', p_address: null, p_city: null, p_upi_id: null, p_show_unpaid_names: true, p_second_person_limit_paise: 1 },
    list_join_requests: { p_society },
    decide_join_request: { p_request: x.request, p_approve: true },
    list_members: { p_society },
    add_member: { p_society, ...person },
    update_member: { p_member: a.p.member.member_id, ...person },
    issue_invite: { p_member: x.listed.member_id },
    approve_powers: { p_member: a.p.member.member_id },
    unlink_member: { p_member: a.p.member.member_id },
    remove_member: { p_member: a.p.member.member_id },
    block_member: { p_member: a.p.member.member_id },
    list_blocked: { p_society },
    unblock_member: { p_block: x.block },
    list_events: { p_society },
    create_event: { p_society, ...event, p_visibility: 'society', p_amount_paise: null, p_due_on: null, p_leftover_note: null, p_excluded_flats: [] },
    update_event: { p_event, ...event },
    cancel_event: { p_event },
    list_guests: { p_event: x.open.id },
    create_dues: { p_society, p_title: 'Hacked', p_amount_paise: 100, p_due_on: null, p_excluded_flats: [] },
    list_collections: { p_society },
    list_charges: { p_collection: x.dues },
    set_included: { p_charge: x.charge.id, p_included: false },
    change_amount: { p_collection: x.dues, p_amount_paise: 1 },
    cancel_collection: { p_collection: x.dues },
    my_dues: { p_society },
    report_payment: { p_charge: x.waiting.id, p_method: 'cash', p_reference: null },
    confirm_payment: { p_charge: x.waiting.id, p_method: 'cash', p_reference: null, p_request_id: uuid() },
    reject_payment: { p_charge: x.waiting.id },
    dispute_payment: { p_ledger: x.ledger },
    money_summary: { p_society, p_event: null },
    list_money: { p_society, p_event: null },
    add_expense: { p_society, p_event: null, p_category: 'lift', p_photo_path: null, ...money },
    add_income: { p_society, p_event: null, p_category: 'parking', ...money },
    list_expense_requests: { p_society },
    decide_expense: { p_expense: x.expense, p_approve: true },
    reverse_entry: { p_ledger: x.ledger, p_reason: 'Hacked' },
    save_month_check: { p_society, p_month: `${today().slice(0, 7)}-01`, p_bank_paise: 0, p_cash_paise: 0, p_photo_path: null },
    list_month_checks: { p_society },
    list_notices: { p_society },
    post_notice: { p_society, p_title: 'Hacked', p_body: 'Hacked' },
    list_notifications: { p_society },
  };
};
// These take no id of a society, or are for everybody. They have their own tests.
const others = ['my_memberships', 'my_lang', 'set_lang', 'delete_my_account', 'create_society', 'preview_invite', 'claim_invite', 'my_waiting', 'request_join', 'list_public_events',
  'join_public_event', 'leave_public_event', 'mark_notifications_read'];

// "xmin" changes when a row is touched, so equal dumps mean that nothing was written.
const dump = async () => {
  const out = {};
  for (const { relname } of await w.admin(`select relname from pg_class where relkind = 'r' and relnamespace = 'public'::regnamespace and relname <> 'profiles'`)) {
    out[relname] = await w.admin(`select t.xmin::text as v, t::text as t from public.${relname} t order by 2`);
  }
  return out;
};

test('the list of calls covers every function', () => {
  assert.deepEqual([...Object.keys(calls()), ...others].sort(), [...w.signatures.keys()].sort());
});

test('people of society B and strangers are refused by every function, and nothing changes', async () => {
  const stranger = await w.person();
  const before = await dump();
  for (const [who, login] of [['chairman of B', b.chairman.login], ['treasurer of B', b.p.treasurer.login], ['member of B', b.p.member.login], ['stranger', stranger]]) {
    for (const [name, args] of Object.entries(calls())) {
      await assert.rejects(w.rpc(login, name, args), (e) => {
        assert.match(e.message, /^(NOT_ALLOWED|NOT_FOUND)$/, `${who}: ${name}`);
        return true;
      }, `${who}: ${name} was not refused`);
    }
  }
  assert.deepEqual(await dump(), before);
});

test('an outsider gets the same answer for a real id as for one that does not exist', async () => {
  const outsider = b.chairman.login;
  for (const [name, args] of Object.entries(calls())) {
    const fake = Object.fromEntries(Object.entries(args).map(([k, v]) => [k, /^p_(society|member|request|event|collection|charge|ledger|expense|block)$/.test(k) && v ? uuid() : v]));
    const answer = (x) => w.rpc(outsider, name, x).then(() => 'ok', (e) => e.message);
    assert.equal(await answer(args), await answer(fake), name);
  }
});

test('anon can call nothing and read nothing', async () => {
  const all = { ...calls(), ...Object.fromEntries(others.map((n) => [n, {}])) };
  for (const [name, args] of Object.entries(all)) {
    const f = w.signatures.get(name);
    const full = Object.fromEntries(f.args.map((x) => (typeof x === 'string' ? JSON.parse(x) : x)).map(([arg]) => [arg, args[arg] ?? null]));
    await forbidden(w.rpc(null, name, full));
  }
  for (const { relname } of await w.admin(`select relname from pg_class where relkind = 'r' and relnamespace = 'public'::regnamespace`)) {
    await forbidden(w.sql(null, `select 1 from public.${relname}`));
  }
  await forbidden(w.sql(null, 'select private.my_societies()'));
  assert.deepEqual(await w.sql(null, 'select * from storage.objects'), []);
});

test('table reads from outside return no row of society A, except public_events', async () => {
  const people = [b.chairman.login, b.p.member.login, await w.person()];
  const tables = await w.admin(`
    select c.relname, string_agg(quote_ident(a.attname), ', ') as columns, bool_or(a.attname = 'society_id') as has_society
    from pg_class c join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
    where c.relkind = 'r' and c.relnamespace = 'public'::regnamespace and has_column_privilege('authenticated', c.oid, a.attnum, 'SELECT') group by 1`);
  assert.equal(tables.length, 17, 'every table but invites can be read by somebody');
  for (const login of people) {
    for (const t of tables) {
      const text = JSON.stringify(await w.sql(login, `select ${t.columns} from public.${t.relname}`));
      if (t.relname === 'public_events') {
        assert.ok(text.includes(x.open.id) && !text.includes(x.event.id));
        assert.ok(!/SECRET-A|70000|leftover|created_by/.test(text));
      } else {
        assert.ok(!text.includes(a.id) && !text.includes('SECRET-A') && !text.includes(a.p.member.member_id), t.relname);
      }
    }
  }
  // The same query shows A's own secretary plenty, so the check above can fail.
  const own = JSON.stringify(await w.sql(a.p.secretary.login, 'select * from public.notices'));
  assert.ok(own.includes('SECRET-A'));
});

test('storage: outsiders can neither see nor add files in the folder of society A', async () => {
  for (const login of [b.chairman.login, b.p.treasurer.login, await w.person()]) {
    assert.deepEqual(await w.sql(login, 'select name from storage.objects where name like $1', [`${a.id}%`]), []);
    await forbidden(w.sql(login, `insert into storage.objects (bucket_id, name, owner_id) values ('proofs', $1, $2)`, [`${a.id}/${uuid()}.jpg`, login]));
  }
  assert.equal((await w.sql(a.p.treasurer.login, 'select name from storage.objects')).length, 1);
});

test('a photo, an event or a flat of another society cannot be slipped in', async () => {
  const boss = b.chairman.login;
  await refused('BAD_INPUT', b.spend(boss, { p_photo_path: x.photo }));
  await refused('BAD_INPUT', b.spend(boss, { p_photo_path: `${b.id}/../${a.id}/${uuid()}.jpg` }));
  await refused('NOT_FOUND', b.spend(boss, { p_event: x.event.id }));
  await refused('NOT_FOUND', b.earn(boss, { p_event: x.event.id }));
  await refused('NOT_FOUND', b.summary(boss, x.event.id));
  await refused('NOT_FOUND', b.money(boss, x.event.id));
  await refused('BAD_INPUT', b.dues(boss, { p_excluded_flats: [a.p.member.flat_id] }));
  await refused('BAD_INPUT', b.event(boss, { p_amount_paise: 100, p_excluded_flats: [a.p.member.flat_id] }));
  // A low_secretary's right to spend for their own event reaches no other society.
  const mine = await b.event(b.p.low_secretary.login);
  await refused('NOT_FOUND', a.spend(b.p.low_secretary.login, { p_event: mine.id }));
});

test('open events: any signed-in person sees them and signs up; only the hosts see the guests', async () => {
  const [guest, nosy] = [await w.person(), await w.person()];
  const list = await w.rpc(guest, 'list_public_events');
  assert.deepEqual(list.map((e) => e.event_id), [x.open.id]);
  const join = (login, a) => w.rpc(login, 'join_public_event', { p_event: x.open.id, p_name: 'Guest One', p_people: 4, ...a });
  for (const p_people of [0, -3, 51, null]) await refused('BAD_INPUT', join(guest, { p_people }));
  await refused('NOT_FOUND', join(guest, { p_event: x.event.id }));  // society-only
  await join(guest);
  await join(guest, { p_people: 2 });
  await join(b.p.member.login, { p_name: 'From B' });
  assert.deepEqual((await w.rpc(a.p.low_secretary.login, 'list_guests', { p_event: x.open.id })).map((g) => [g.guest_name, g.people_count]), [['Guest One', 2], ['From B', 4]]);
  await refused('NOT_FOUND', w.rpc(nosy, 'list_guests', { p_event: x.open.id }));
  await refused('NOT_ALLOWED', w.rpc(a.p.member.login, 'list_guests', { p_event: x.open.id }));
  assert.equal((await w.sql(guest, 'select * from public.event_guests')).length, 1);
  for (const login of [nosy, b.chairman.login, a.p.member.login, a.p.treasurer.login]) assert.deepEqual(await w.sql(login, 'select * from public.event_guests'), []);
  assert.equal((await w.rpc(guest, 'list_public_events'))[0].my_people_count, 2);
  await w.rpc(nosy, 'leave_public_event', { p_event: x.open.id });
  assert.equal((await w.rpc(a.chairman.login, 'list_guests', { p_event: x.open.id })).length, 2, 'you can only take back your own sign-up');
  await w.rpc(guest, 'leave_public_event', { p_event: x.open.id });
  assert.equal((await w.rpc(a.chairman.login, 'list_guests', { p_event: x.open.id })).length, 1);
});

test('a cancelled open event stays visible only to its guests', async () => {
  const e = await a.event(a.p.secretary.login, { p_visibility: 'open' });
  const [guest, other] = [await w.person(), await w.person()];
  await w.rpc(guest, 'join_public_event', { p_event: e.id, p_name: 'G', p_people: 1 });
  await w.rpc(a.p.secretary.login, 'update_event', { p_event: e.id, p_title: 'New title', p_details: 'd', p_place: 'p', p_starts_at: inDays(2) });
  assert.equal((await w.rpc(other, 'list_public_events')).find((y) => y.event_id === e.id).title, 'New title');
  await w.rpc(a.p.secretary.login, 'cancel_event', { p_event: e.id });
  assert.equal((await w.rpc(guest, 'list_public_events')).find((y) => y.event_id === e.id).status, 'cancelled');
  assert.equal((await w.rpc(other, 'list_public_events')).find((y) => y.event_id === e.id), undefined);
  await refused('ALREADY_DONE', w.rpc(other, 'join_public_event', { p_event: e.id, p_name: 'G', p_people: 1 }));
});

test('an open event needs three different people in the host society', async () => {
  const s = await w.society();
  const open = () => s.event(s.chairman.login, { p_visibility: 'open' });
  await refused('TOO_FEW_MEMBERS', open());
  await s.join({ flat: '2', login: s.chairman.login });
  await s.join({ flat: '3', login: s.chairman.login });
  await s.list({ flat: '4' });
  await refused('TOO_FEW_MEMBERS', open());  // one person with three seats, and one not joined
  await s.join({ flat: '5' });
  await s.join({ flat: '6' });
  await open();
});

test('own rows: language and messages', async () => {
  const [one, two] = [a.p.member.login, a.p.neighbour.login];
  await w.rpc(one, 'set_lang', { p_lang: 'mr' });
  await w.rpc(one, 'set_lang', { p_lang: 'hi' });
  await w.rpc(two, 'set_lang', { p_lang: 'en' });
  await refused('BAD_INPUT', w.rpc(one, 'set_lang', { p_lang: 'xx' }));
  assert.equal(await w.rpc(one, 'my_lang'), 'hi');
  assert.deepEqual(await w.sql(one, 'select lang from public.profiles'), [{ lang: 'hi' }]);
  const unread = async (login) => (await w.rpc(login, 'list_notifications', { p_society: a.id })).filter((n) => !n.read_at).length;
  const before = await unread(two);
  assert.ok((await unread(one)) > 0 && before > 0);
  await w.rpc(one, 'mark_notifications_read', { p_society: a.id });
  assert.equal(await unread(one), 0);
  assert.equal(await unread(two), before);
  assert.deepEqual((await w.sql(one, 'select distinct user_id from public.notifications')).map((r) => r.user_id), [one]);
});

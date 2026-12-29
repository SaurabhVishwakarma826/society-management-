// Who may do what, the last admin, and the narrow rights of a low_secretary.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createWorld, forbidden, inDays, refused, today, uuid } from './helpers.mjs';

let w;
before(async () => { w = await createWorld(); });
after(() => w.close());

const ALL = ['chairman', 'co_chairman', 'secretary', 'low_secretary', 'treasurer', 'member'];
const ADMIN = ['chairman', 'co_chairman'];
const NOTICE = [...ADMIN, 'secretary'];
const EVENT = [...NOTICE, 'low_secretary'];
const MONEY = [...ADMIN, 'secretary', 'treasurer'];

test('the role table: each action works for exactly the roles in the spec', async () => {
  const s = await w.fullSociety();
  const p_society = s.id;
  const collection = await s.dues();
  const listed = await s.list({ flat: '700' });
  const event = await s.event(s.chairman.login, { p_visibility: 'open', p_amount_paise: 100 });
  const waiting = async () => {
    await s.spend(s.chairman.login, { p_amount_paise: 700000 });
    return (await w.rpc(s.chairman.login, 'list_expense_requests', { p_society })).at(-1).id;
  };
  const person = (login) => ({ p_name: 'P', p_flat: '700', p_phone: null, p_role: 'member', p_post_name: null, p_no_app: false });
  let n = 0;
  const actions = [
    [ADMIN, 'add_member', () => ({ p_society, ...person() })],
    [ADMIN, 'update_member', () => ({ p_member: listed.member_id, ...person() })],
    [ADMIN, 'issue_invite', () => ({ p_member: listed.member_id })],
    [ADMIN, 'list_join_requests', () => ({ p_society })],
    [ADMIN, 'remove_member', async () => ({ p_member: (await s.list({ flat: '701' })).member_id })],
    [ADMIN, 'unlink_member', async () => ({ p_member: (await s.join({ flat: '702' })).member_id })],
    [[...MONEY, 'low_secretary'], 'block_member', async () => ({ p_member: (await s.join({ flat: '704' })).member_id })],
    [ADMIN, 'list_blocked', () => ({ p_society })],
    [ADMIN, 'unblock_member', async () => {
      await w.rpc(s.chairman.login, 'block_member', { p_member: (await s.join({ flat: '705' })).member_id });
      return { p_block: (await w.rpc(s.chairman.login, 'list_blocked', { p_society }))[0].id };
    }],
    [ADMIN, 'approve_powers', async () => ({ p_member: (await s.join({ flat: '703', role: 'treasurer', approve: false })).member_id })],
    [ADMIN, 'update_society', () => ({ p_society, p_name: 'N', p_address: null, p_city: null, p_upi_id: 'soc@bank', p_show_unpaid_names: false, p_second_person_limit_paise: 500000 })],
    [NOTICE, 'post_notice', () => ({ p_society, p_title: `T${n++}`, p_body: 'B' })],
    [EVENT, 'create_event', () => ({ p_society, p_title: `E${n++}`, p_details: null, p_place: null, p_starts_at: inDays(4), p_visibility: 'society', p_amount_paise: 100, p_due_on: null, p_leftover_note: null, p_excluded_flats: [] })],
    [NOTICE, 'update_event', () => ({ p_event: event.id, p_title: `E${n++}`, p_details: null, p_place: null, p_starts_at: inDays(4) })],
    [EVENT, 'list_guests', () => ({ p_event: event.id })],
    [NOTICE, 'cancel_event', async () => ({ p_event: (await s.event()).id })],
    [MONEY, 'create_dues', () => ({ p_society, p_title: `D${n++}`, p_amount_paise: 100, p_due_on: null, p_excluded_flats: [] })],
    [MONEY, 'change_amount', () => ({ p_collection: collection, p_amount_paise: 100 + n++ })],
    [MONEY, 'set_included', async () => ({ p_charge: (await s.charge(collection, s.p.neighbour)).id, p_included: n++ % 2 === 0 })],
    [MONEY, 'cancel_collection', async () => ({ p_collection: await s.dues() })],
    [MONEY, 'confirm_payment', async () => ({ p_charge: (await s.charge(await s.dues(), s.p.neighbour)).id, p_method: 'upi', p_reference: null, p_request_id: uuid() })],
    [MONEY, 'reject_payment', async () => {
      const { id } = await s.charge(await s.dues(), s.p.neighbour);
      await w.rpc(s.p.neighbour.login, 'report_payment', { p_charge: id, p_method: 'cash', p_reference: null });
      return { p_charge: id };
    }],
    [MONEY, 'add_expense', () => ({ p_society, p_event: null, p_amount_paise: 100, p_category: 'lift', p_note: null, p_method: 'cash', p_happened_on: today(), p_photo_path: null, p_request_id: uuid() })],
    [MONEY, 'add_income', () => ({ p_society, p_event: null, p_amount_paise: 100, p_category: 'parking', p_note: null, p_method: 'cash', p_happened_on: today(), p_request_id: uuid() })],
    [MONEY, 'reverse_entry', async () => {
      await s.earn(s.chairman.login);
      return { p_ledger: (await s.ledger()).at(-1).id, p_reason: 'Wrong' };
    }],
    [MONEY.filter((r) => r !== 'chairman'), 'decide_expense', async () => ({ p_expense: await waiting(), p_approve: true })],
    [MONEY, 'save_month_check', () => ({ p_society, p_month: `${today().slice(0, 7)}-01`, p_bank_paise: n++, p_cash_paise: 0, p_photo_path: null })],
    [[...MONEY, 'low_secretary'], 'list_expense_requests', () => ({ p_society })],
    ...['list_members', 'list_events', 'list_collections', 'my_dues', 'money_summary', 'list_money', 'list_month_checks', 'list_notices', 'list_notifications'].map((f) => [ALL, f, () => ({ p_society })]),
    [ALL, 'list_charges', () => ({ p_collection: collection })],
  ];
  for (const [allowed, name, args] of actions) {
    for (const role of ALL) {
      const answer = await w.rpc(s.p[role].login, name, await args()).then(() => 'ok', (e) => e.message);
      const expected = allowed.includes(role) ? 'ok' : name === 'decide_expense' && role === 'chairman' ? 'OWN_EXPENSE' : 'NOT_ALLOWED';
      assert.equal(answer, expected, `${role}: ${name}`);
    }
  }
});

test('low_secretary: edits, cancels and handles money only for events they created', async () => {
  const s = await w.fullSociety();
  const low = s.p.low_secretary.login;
  const theirs = await s.event(s.p.secretary.login, { p_amount_paise: 50000 });
  const mine = await s.event(low, { p_amount_paise: 50000 });
  const dues = await s.dues();
  const edit = (e) => w.rpc(low, 'update_event', { p_event: e.id, p_title: 'Edited', p_details: null, p_place: null, p_starts_at: inDays(3) });
  const charge = async (k, m = s.p.member) => (await s.charge(k, m)).id;

  await refused('NOT_ALLOWED', edit(theirs));
  await refused('NOT_ALLOWED', w.rpc(low, 'cancel_event', { p_event: theirs.id }));
  for (const k of [theirs.collection_id, dues]) {
    await refused('NOT_ALLOWED', s.confirm(low, await charge(k)));
    await refused('NOT_ALLOWED', w.rpc(low, 'reject_payment', { p_charge: await charge(k) }));
    await refused('NOT_ALLOWED', w.rpc(low, 'set_included', { p_charge: await charge(k), p_included: false }));
    await refused('NOT_ALLOWED', w.rpc(low, 'change_amount', { p_collection: k, p_amount_paise: 1 }));
    await refused('NOT_ALLOWED', w.rpc(low, 'cancel_collection', { p_collection: k }));
    assert.equal((await w.rpc(low, 'list_charges', { p_collection: k })).length, 1, 'only the own flat');
  }
  for (const e of [null, theirs.id]) {
    await refused('NOT_ALLOWED', s.spend(low, { p_event: e }));
    await refused('NOT_ALLOWED', s.earn(low, { p_event: e }));
  }
  await refused('NOT_ALLOWED', w.rpc(low, 'save_month_check', { p_society: s.id, p_month: `${today().slice(0, 7)}-01`, p_bank_paise: 0, p_cash_paise: 0, p_photo_path: null }));
  await refused('NOT_ALLOWED', s.dues(low));

  await edit(mine);
  await s.confirm(low, await charge(mine.collection_id));
  await refused('OWN_PAYMENT', s.confirm(low, await charge(mine.collection_id, s.p.low_secretary)));
  await w.rpc(low, 'set_included', { p_charge: await charge(mine.collection_id, s.p.neighbour), p_included: false });
  await w.rpc(low, 'change_amount', { p_collection: mine.collection_id, p_amount_paise: 60000 });
  await s.spend(low, { p_event: mine.id });
  await s.earn(low, { p_event: mine.id });
  assert.equal((await w.rpc(low, 'list_charges', { p_collection: mine.collection_id })).length, 7);
  assert.deepEqual(await w.rpc(low, 'list_events', { p_society: s.id }).then((l) => Object.fromEntries(l.map((e) => [e.id, e.can_manage]))), { [mine.id]: true, [theirs.id]: false });
  const totals = await w.rpc(low, 'list_collections', { p_society: s.id });
  assert.deepEqual(totals.filter((k) => k.can_manage).map((k) => k.collection_id), [mine.collection_id]);

  // A big expense for the own event waits, and they cannot approve it or anybody else's.
  assert.deepEqual(await s.spend(low, { p_event: mine.id, p_amount_paise: 500001 }), { waiting: true });
  await s.spend(s.p.treasurer.login, { p_event: mine.id, p_amount_paise: 500001 });
  await s.spend(s.p.treasurer.login, { p_amount_paise: 500001 });
  const seen = await w.rpc(low, 'list_expense_requests', { p_society: s.id });
  assert.deepEqual(seen.map((r) => r.mine), [true, false], 'only those of the own event');
  for (const r of seen) await refused('NOT_ALLOWED', w.rpc(low, 'decide_expense', { p_expense: r.id, p_approve: true }));

  // Direct reads follow the same line.
  const rows = await w.sql(low, 'select distinct event_id from public.ledger_entries');
  assert.deepEqual(rows, [{ event_id: mine.id }]);
  await s.confirm(s.p.treasurer.login, await charge(dues));
  const [payment] = (await s.ledger()).filter((l) => l.collection_id === dues);
  await refused('NOT_ALLOWED', w.rpc(low, 'reverse_entry', { p_ledger: payment.id, p_reason: 'x' }));
  const [own] = (await s.ledger()).filter((l) => l.collection_id === mine.collection_id);
  await w.rpc(low, 'reverse_entry', { p_ledger: own.id, p_reason: 'x' });

  // Take the post away: the rights over the event go with it.
  await w.rpc(s.chairman.login, 'update_member', { p_member: s.p.low_secretary.member_id, p_name: 'Low', p_flat: '203', p_phone: null, p_role: 'member', p_post_name: null, p_no_app: false });
  await refused('NOT_ALLOWED', edit(mine));
  await refused('NOT_ALLOWED', s.spend(low, { p_event: mine.id }));
  assert.deepEqual(await w.sql(low, 'select id from public.ledger_entries'), []);
});

test('the last admin cannot be demoted, removed or unlinked, by anybody', async () => {
  const s = await w.society();
  const boss = s.chairman;
  const demote = (by, m, role = 'member') => w.rpc(by, 'update_member', { p_member: m.member_id, p_name: 'X', p_flat: m.flat, p_phone: null, p_role: role, p_post_name: null, p_no_app: false });
  const remove = (by, m) => w.rpc(by, 'remove_member', { p_member: m.member_id });
  const unlink = (by, m) => w.rpc(by, 'unlink_member', { p_member: m.member_id });
  const alone = async () => {
    for (const role of ['member', 'secretary', 'treasurer', 'low_secretary']) await refused('LAST_ADMIN', demote(boss.login, boss, role));
    await refused('LAST_ADMIN', remove(boss.login, boss));
    await refused('LAST_ADMIN', unlink(boss.login, boss));
  };
  await alone();
  // Listed but not joined, joined but not approved: neither counts as another admin.
  const listed = await s.list({ role: 'co_chairman', flat: '2' });
  await alone();
  const waiting = await s.join({ role: 'co_chairman', flat: '3', approve: false });
  await alone();
  await demote(boss.login, boss, 'co_chairman');  // admin to admin is fine

  await w.rpc(boss.login, 'approve_powers', { p_member: waiting.member_id });
  await demote(waiting.login, boss);
  await refused('NOT_ALLOWED', remove(boss.login, listed));
  await refused('LAST_ADMIN', demote(waiting.login, waiting));
  await refused('LAST_ADMIN', unlink(waiting.login, waiting));
  await remove(waiting.login, listed);
  const [{ n }] = await w.admin(`select count(*)::int as n from public.members where society_id = $1 and status = 'active' and user_id is not null and powers_approved and role in ('chairman', 'co_chairman')`, [s.id]);
  assert.equal(n, 1);
});

test('a role change works at once and is written to the audit log, which only admins read', async () => {
  const s = await w.fullSociety();
  const { member, treasurer } = s.p;
  const change = (m, role, flat) => w.rpc(s.chairman.login, 'update_member', { p_member: m.member_id, p_name: 'Name', p_flat: flat ?? m.flat, p_phone: null, p_role: role, p_post_name: 'Khajina', p_no_app: false });
  await change(member, 'treasurer');
  await s.earn(member.login);
  await change(treasurer, 'member');
  await refused('NOT_ALLOWED', s.earn(treasurer.login));
  await change(member, 'treasurer', '999');
  await s.settings({ p_second_person_limit_paise: 100, p_upi_id: 'soc.1@okbank' });
  const read = (login) => w.sql(login, `select action, details from public.audit_log where society_id = $1 order by created_at`, [s.id]);
  const log = await read(s.p.co_chairman.login);
  assert.deepEqual(log.filter((l) => l.action === 'role_changed').map((l) => l.details), [{ old: 'member', new: 'treasurer' }, { old: 'treasurer', new: 'member' }]);
  assert.equal(log.filter((l) => l.action === 'flat_changed').length, 1);
  assert.equal(log.find((l) => l.action === 'settings_changed').details.new.upi_id, 'soc.1@okbank');
  assert.ok(log.some((l) => l.action === 'joined'));
  for (const p of [s.p.secretary, member, treasurer, s.p.neighbour]) assert.deepEqual(await read(p.login), []);
});

test('who gets which message', async () => {
  const s = await w.fullSociety();
  const types = async (role) => (await s.inbox(s.p[role].login)).map((n) => n.type);
  const clear = () => w.admin('delete from public.notifications where society_id = $1', [s.id]);
  const who = async (type) => {
    const got = [];
    for (const role of [...ALL, 'neighbour']) if ((await types(role)).includes(type)) got.push(role);
    return got;
  };
  await clear();
  await w.rpc(s.p.secretary.login, 'post_notice', { p_society: s.id, p_title: 'T', p_body: 'B' });
  assert.deepEqual(await who('notice'), ['chairman', 'co_chairman', 'low_secretary', 'treasurer', 'member', 'neighbour']);
  const e = await s.event(s.p.low_secretary.login, { p_amount_paise: 50000, p_excluded_flats: [s.p.neighbour.flat_id] });
  assert.deepEqual(await who('event'), ['chairman', 'co_chairman', 'secretary', 'treasurer', 'member', 'neighbour']);
  assert.deepEqual(await who('due'), [...ALL], 'not the excluded home');
  await clear();
  const charge = await s.charge(e.collection_id, s.p.member);
  const report = () => w.rpc(s.p.member.login, 'report_payment', { p_charge: charge.id, p_method: 'upi', p_reference: 'UTR1' });
  await report();
  await w.rpc(s.p.treasurer.login, 'reject_payment', { p_charge: charge.id });
  await report();
  await s.confirm(s.p.treasurer.login, charge.id);
  const [paid] = (await s.ledger()).slice(-1);
  await w.rpc(s.p.member.login, 'dispute_payment', { p_ledger: paid.id });
  await w.rpc(s.p.member.login, 'dispute_payment', { p_ledger: paid.id });
  await w.rpc(s.p.treasurer.login, 'reverse_entry', { p_ledger: paid.id, p_reason: 'Bounced' });
  for (const t of ['payment_rejected', 'payment_confirmed', 'payment_reversed']) assert.deepEqual(await who(t), ['member'], t);
  assert.deepEqual(await who('payment_disputed'), EVENT.concat('treasurer').sort((x, y) => ALL.indexOf(x) - ALL.indexOf(y)));
  assert.equal((await types('treasurer')).length, 1, 'a repeated dispute is sent once');
  const confirmed = (await s.inbox(s.p.member.login)).find((n) => n.type === 'payment_confirmed').params;
  assert.deepEqual({ ...confirmed, title: 0 }, { title: 0, amount_paise: 50000, flat: s.p.member.flat, by: 'The treasurer', ledger_id: paid.id, collection_id: e.collection_id, event_id: e.id });
  await clear();
  await s.spend(s.p.treasurer.login, { p_amount_paise: 600000 });
  assert.deepEqual(await who('expense_waiting'), ['chairman', 'co_chairman', 'secretary']);
  await forbidden(w.sql(s.p.member.login, 'update public.notifications set read_at = now()'));
});

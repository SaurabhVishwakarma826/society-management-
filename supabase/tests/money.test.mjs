// Rules 3 to 6 and 8: append-only, calculated totals, nobody signs off their own money, exclusions, paise and dates.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createWorld, forbidden, refused, today, uuid } from './helpers.mjs';

let w;
before(async () => { w = await createWorld(); });
after(() => w.close());

const report = (m, charge, p_method = 'upi') => w.rpc(m.login, 'report_payment', { p_charge: charge.id, p_method, p_reference: 'UTR 1' });
const include = (by, charge, p_included) => w.rpc(by, 'set_included', { p_charge: charge.id, p_included });
const reverse = (by, entry, p_reason = 'Mistake') => w.rpc(by, 'reverse_entry', { p_ledger: entry.id, p_reason });
const month = `${today().slice(0, 7)}-01`;
const lastMonth = () => {
  const d = new Date(`${month}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() - 1);
  return d.toISOString().slice(0, 10);
};

test('50 homes x Rs 500 = 25,000; without 4 homes 23,000; nobody else pays more', async () => {
  const s = await w.society();
  for (let i = 1; i < 50; i++) await s.list({ flat: `F-${i}` });
  const e = await s.event(s.chairman.login, { p_amount_paise: 50000 });
  const pick = async () => {
    const t = await s.totals(e.collection_id);
    return [t.homes_total, t.homes_included, t.expected_paise, t.received_paise];
  };
  assert.deepEqual(await pick(), [50, 50, 2500000, 0]);
  const charges = await w.rpc(s.chairman.login, 'list_charges', { p_collection: e.collection_id });
  assert.deepEqual(charges.slice(0, 4).map((c) => c.flat_label), ['101', 'F-1', 'F-2', 'F-3'], 'F-2 comes before F-10');
  const out = charges.filter((c) => !c.is_mine).slice(0, 4);
  for (const c of out) await include(s.chairman.login, c, false);
  assert.deepEqual(await pick(), [50, 46, 2300000, 0]);
  const amounts = (await w.rpc(s.chairman.login, 'list_charges', { p_collection: e.collection_id })).map((c) => c.amount_paise);
  assert.deepEqual([...new Set(amounts)], [50000]);
  for (const c of charges.filter((x) => !x.is_mine).slice(4, 44)) await s.confirm(s.chairman.login, c.id);
  assert.deepEqual(await pick(), [50, 46, 2300000, 2000000], '40 paid: 20,000 received, 3,000 to come');
  await include(s.chairman.login, out[0], true);
  assert.deepEqual(await pick(), [50, 47, 2350000, 2000000]);

  // The same when the homes are left out from the start.
  const second = await s.event(s.chairman.login, { p_amount_paise: 50000, p_excluded_flats: out.map((c) => c.flat_id) });
  assert.equal((await s.totals(second.collection_id)).expected_paise, 2300000);
});

test('only flats with an active member are charged', async () => {
  const s = await w.society();
  await s.list({ flat: '102' });
  await s.list({ flat: '102', name: 'Family' });
  const gone = await s.list({ flat: '103' });
  await w.rpc(s.chairman.login, 'remove_member', { p_member: gone.member_id });
  const typo = await s.list({ flat: '10l' });
  await w.rpc(s.chairman.login, 'update_member', { p_member: typo.member_id, p_name: 'P', p_flat: '104', p_phone: null, p_role: 'member', p_post_name: null, p_no_app: true });
  for (const k of [await s.dues(), (await s.event(s.chairman.login, { p_amount_paise: 100 })).collection_id]) {
    assert.deepEqual((await w.rpc(s.chairman.login, 'list_charges', { p_collection: k })).map((c) => [c.flat_label, c.people]), [['101', 'Chairman'], ['102', 'Person, Family'], ['104', 'P']]);
  }
});

test('a payment counts only after an officer confirms it', async () => {
  const s = await w.fullSociety();
  const { member, treasurer, neighbour } = s.p;
  const k = await s.dues();
  const charge = await s.charge(k, member);
  await refused('NOT_ALLOWED', report(neighbour, charge));
  await refused('BAD_INPUT', report(member, charge, 'gold'));
  await report(member, charge);
  await report(member, charge, 'cash');  // corrected, still waiting
  assert.deepEqual(await s.summary(), { collected_paise: 0, spent_paise: 0, left_paise: 0 });
  assert.equal((await s.totals(k)).homes_waiting, 1);
  await refused('NOT_ALLOWED', s.confirm(member.login, charge.id));
  await w.rpc(treasurer.login, 'reject_payment', { p_charge: charge.id });
  await refused('ALREADY_DONE', w.rpc(treasurer.login, 'reject_payment', { p_charge: charge.id }));
  await report(member, charge);
  assert.deepEqual(await s.confirm(treasurer.login, charge.id), { entry_no: 1 });
  const [due] = await w.rpc(member.login, 'my_dues', { p_society: s.id });
  assert.deepEqual([due.state, due.receipt_no, due.paid_on], ['paid', 1, today()]);
  await refused('ALREADY_DONE', report(member, charge));
  assert.deepEqual(await s.summary(), { collected_paise: 50000, spent_paise: 0, left_paise: 50000 });
  assert.equal((await s.totals(k)).received_paise, 50000);
});

test('double taps with the same request id record once; two officers record once', async () => {
  const s = await w.fullSociety();
  const { treasurer, secretary, member, neighbour } = s.p;
  const k = await s.dues();
  const charge = await s.charge(k, member);
  const id = uuid();
  const both = await Promise.all([s.confirm(treasurer.login, charge.id, id), s.confirm(treasurer.login, charge.id, id)]);
  assert.deepEqual(both, [{ entry_no: 1 }, { entry_no: 1 }]);
  await refused('ALREADY_DONE', s.confirm(secretary.login, charge.id));
  await refused('BAD_INPUT', s.confirm(treasurer.login, (await s.charge(k, neighbour)).id, id));
  await refused('BAD_INPUT', s.confirm(treasurer.login, (await s.charge(k, neighbour)).id, null));

  for (const p_amount_paise of [10000, 900000]) {
    const p_request_id = uuid();
    const [one, two] = [await s.spend(treasurer.login, { p_request_id, p_amount_paise }), await s.spend(treasurer.login, { p_request_id, p_amount_paise })];
    assert.deepEqual(one, two);
    await refused('BAD_INPUT', s.earn(treasurer.login, { p_request_id }));
  }
  const p_request_id = uuid();
  assert.deepEqual(await s.earn(treasurer.login, { p_request_id }), await s.earn(treasurer.login, { p_request_id }));
  await refused('BAD_INPUT', s.spend(treasurer.login, { p_request_id }));
  await refused('BAD_INPUT', s.earn(treasurer.login, { p_request_id: id }));
  assert.deepEqual((await s.ledger()).map((l) => [l.entry_no, l.kind]), [[1, 'income'], [2, 'expense'], [3, 'income']]);
  assert.equal((await w.admin('select count(*)::int as n from public.expense_requests where society_id = $1', [s.id]))[0].n, 1);

  // Approving, then a late retry of the first tap: still once.
  const [big] = await w.admin('select * from public.expense_requests where society_id = $1', [s.id]);
  await w.rpc(secretary.login, 'decide_expense', { p_expense: big.id, p_approve: true });
  await refused('ALREADY_DONE', w.rpc(secretary.login, 'decide_expense', { p_expense: big.id, p_approve: true }));
  assert.deepEqual(await s.spend(treasurer.login, { p_request_id: big.request_id, p_amount_paise: 900000 }), { waiting: false });
  assert.equal((await s.ledger()).length, 4);

  // A retry after the payment was reversed must not record it again.
  await reverse(treasurer.login, (await s.ledger())[0]);
  assert.deepEqual(await s.confirm(treasurer.login, charge.id, id), { entry_no: 1 });
  assert.equal((await s.ledger()).length, 5);
});

test('nobody confirms their own flat, not even with tricks', async () => {
  const s = await w.fullSociety();
  const { treasurer, chairman, co_chairman } = s.p;
  const k = await s.dues();
  const own = await s.charge(k, treasurer);
  await refused('OWN_PAYMENT', s.confirm(treasurer.login, own.id));
  await report(treasurer, own);
  await refused('OWN_PAYMENT', s.confirm(treasurer.login, own.id));

  // A second seat in another flat makes that flat "own" too.
  const second = await s.join({ flat: '900', login: treasurer.login });
  const k2 = await s.dues();
  await refused('OWN_PAYMENT', s.confirm(treasurer.login, (await s.charge(k2, second)).id));

  // An admin who moves out of the flat for a minute, or drops the second seat, stays "own".
  const mine = await s.charge(k, chairman);
  await w.rpc(chairman.login, 'update_member', { p_member: chairman.member_id, p_name: 'C', p_flat: '555', p_phone: null, p_role: 'chairman', p_post_name: null, p_no_app: false });
  await refused('OWN_PAYMENT', s.confirm(chairman.login, mine.id));
  await w.rpc(chairman.login, 'unlink_member', { p_member: second.member_id });
  await refused('OWN_PAYMENT', s.confirm(treasurer.login, (await w.admin('select id from public.charges where collection_id = $1 and flat_id = $2', [k2, second.flat_id]))[0].id));

  await s.confirm(co_chairman.login, own.id);
  const [paid] = await s.ledger();
  await refused('OWN_PAYMENT', reverse(treasurer.login, paid));
  const row = (list) => list.find((r) => r.id === paid.id);
  assert.equal(row(await s.money(treasurer.login)).can_reverse, false);
  assert.equal(row(await s.money(co_chairman.login)).can_reverse, true);
});

test('spending above the limit needs another person; exactly the limit does not', async () => {
  const s = await w.fullSociety();
  const { treasurer, secretary, member } = s.p;
  assert.deepEqual(await s.spend(treasurer.login, { p_amount_paise: 500000 }), { waiting: false });
  assert.deepEqual(await s.spend(treasurer.login, { p_amount_paise: 500001, p_note: 'Lift' }), { waiting: true });
  assert.equal((await s.summary()).spent_paise, 500000, 'waiting money is not spent money');
  const [r] = await w.rpc(treasurer.login, 'list_expense_requests', { p_society: s.id });
  assert.equal(r.mine, true);
  const decide = (login, approve = true) => w.rpc(login, 'decide_expense', { p_expense: r.id, p_approve: approve });
  await refused('OWN_EXPENSE', decide(treasurer.login));
  await refused('NOT_ALLOWED', decide(member.login));
  // Another seat of the same person is still the same person.
  await s.join({ role: 'co_chairman', flat: '901', login: treasurer.login });
  await refused('OWN_EXPENSE', decide(treasurer.login));
  await decide(secretary.login);
  const [row] = await s.money(member.login);
  assert.deepEqual([row.amount_paise, row.recorded_by, row.approved_by, row.title, row.note], [500001, 'The treasurer', 'The secretary', 'repair', 'Lift']);

  await s.spend(treasurer.login, { p_amount_paise: 600000 });
  const [again] = await w.rpc(treasurer.login, 'list_expense_requests', { p_society: s.id });
  await w.rpc(treasurer.login, 'decide_expense', { p_expense: again.id, p_approve: false });  // taking it back is fine
  assert.deepEqual(await w.rpc(secretary.login, 'list_expense_requests', { p_society: s.id }), []);
  assert.equal((await s.ledger()).length, 2);
  await s.settings({ p_second_person_limit_paise: 0 });
  assert.deepEqual(await s.spend(treasurer.login, { p_amount_paise: 1 }), { waiting: true });
});

test('reversal: a linked opposite entry, both visible, the charge is due again, once', async () => {
  const s = await w.fullSociety();
  const { treasurer, secretary, member } = s.p;
  const k = await s.dues();
  const charge = await s.charge(k, member);
  await s.confirm(treasurer.login, charge.id);
  await s.spend(treasurer.login, { p_amount_paise: 20000, p_category: 'water' });
  const [paid, spent] = await s.ledger();
  await refused('BAD_INPUT', reverse(secretary.login, paid, '  '));
  await refused('NOT_ALLOWED', reverse(member.login, paid));
  await reverse(secretary.login, paid, 'Cheque bounced');
  await reverse(secretary.login, spent, 'Wrong bill');
  await refused('ALREADY_DONE', reverse(secretary.login, paid));
  const all = await s.ledger();
  assert.deepEqual(all.map((l) => [l.entry_no, l.kind, l.amount_paise]), [[1, 'income', 50000], [2, 'expense', 20000], [3, 'income', -50000], [4, 'expense', -20000]]);
  assert.deepEqual(all.slice(2).map((l) => l.reverses_id), [paid.id, spent.id]);
  for (const entry of all.slice(2)) await refused('NOT_ALLOWED', reverse(secretary.login, entry));
  assert.deepEqual(await s.summary(), { collected_paise: 0, spent_paise: 0, left_paise: 0 });
  const rows = await s.money(treasurer.login);
  assert.deepEqual(rows.map((r) => [r.entry_no, r.reverses_no, r.reversed, r.can_reverse, r.note]), [[4, 2, false, false, 'Wrong bill'], [3, 1, false, false, 'Cheque bounced'], [2, null, true, false, null], [1, null, true, false, null]]);
  const [due] = await w.rpc(member.login, 'my_dues', { p_society: s.id });
  assert.deepEqual([due.state, due.receipt_no, due.ledger_id], ['due', null, null]);
  assert.deepEqual(await s.confirm(treasurer.login, charge.id), { entry_no: 5 });
  assert.equal((await s.totals(k)).received_paise, 50000);
});

test('a home that has paid, or says so, cannot be excluded', async () => {
  const s = await w.fullSociety();
  const k = await s.dues();
  const charge = await s.charge(k, s.p.member);
  const boss = s.p.treasurer.login;
  await report(s.p.member, charge);
  await refused('HAS_PAYMENT', include(boss, charge, false));
  await s.confirm(boss, charge.id);
  await refused('HAS_PAYMENT', include(boss, charge, false));
  await reverse(boss, (await s.ledger())[0]);
  await include(boss, charge, false);
  await include(boss, charge, false);
  await refused('BAD_INPUT', s.confirm(boss, charge.id));
  await refused('BAD_INPUT', report(s.p.member, charge));
  assert.equal((await s.totals(k)).homes_included, 6);
});

test('changing the amount tells everybody who still owes and leaves payments alone', async () => {
  const s = await w.fullSociety();
  const k = await s.dues();
  const [paid, waiting, due] = [await s.charge(k, s.p.member), await s.charge(k, s.p.neighbour), await s.charge(k, s.p.secretary)];
  await s.confirm(s.p.treasurer.login, paid.id);
  await report(s.p.neighbour, waiting);
  await w.admin('delete from public.notifications where society_id = $1', [s.id]);
  await w.rpc(s.p.treasurer.login, 'change_amount', { p_collection: k, p_amount_paise: 60000 });
  const amount = async (c) => (await w.admin('select amount_paise from public.charges where id = $1', [c.id]))[0].amount_paise;
  assert.deepEqual([await amount(paid), await amount(waiting), await amount(due)], [50000, 50000, 60000]);
  assert.equal((await s.totals(k)).expected_paise, 5 * 60000 + 2 * 50000);
  assert.equal((await s.inbox(s.p.secretary.login))[0].params.amount_paise, 60000);
  assert.deepEqual(await s.inbox(s.p.member.login), []);
  await w.rpc(s.p.treasurer.login, 'reject_payment', { p_charge: waiting.id });
  assert.equal(await amount(waiting), 60000);
  for (const bad of [0, -5, null, 100000000001]) await refused('BAD_INPUT', w.rpc(s.p.treasurer.login, 'change_amount', { p_collection: k, p_amount_paise: bad }));
});

test('cancelling: unpaid dues vanish, payments stay, reported money can still be recorded', async () => {
  const s = await w.fullSociety();
  const { member, neighbour, treasurer } = s.p;
  const e = await s.event(s.chairman.login, { p_amount_paise: 50000 });
  const [a, b, c] = [await s.charge(e.collection_id, member), await s.charge(e.collection_id, neighbour), await s.charge(e.collection_id, s.p.secretary)];
  await s.confirm(treasurer.login, a.id);
  await report(neighbour, b);
  await w.rpc(s.chairman.login, 'cancel_event', { p_event: e.id });
  const dues = async (p) => (await w.rpc(p.login, 'my_dues', { p_society: s.id })).map((d) => d.state);
  assert.deepEqual([await dues(member), await dues(neighbour), await dues(s.p.secretary)], [['paid'], ['waiting'], []]);
  await refused('ALREADY_DONE', s.confirm(treasurer.login, c.id));
  await refused('ALREADY_DONE', report(s.p.secretary, c));
  await refused('ALREADY_DONE', include(treasurer.login, c, false));
  await refused('ALREADY_DONE', w.rpc(treasurer.login, 'cancel_collection', { p_collection: e.collection_id }));
  await s.confirm(treasurer.login, b.id);
  assert.equal((await s.summary(member.login, e.id)).collected_paise, 100000);
  assert.equal((await s.totals(e.collection_id)).status, 'cancelled');
});

test('no app role can change or delete a money entry, and even the owner is stopped by triggers', async () => {
  const s = await w.fullSociety();
  await s.earn(s.p.treasurer.login);
  await w.rpc(s.p.treasurer.login, 'save_month_check', { p_society: s.id, p_month: month, p_bank_paise: 1, p_cash_paise: 1, p_photo_path: null });
  const service = (sql) => w.db.transaction(async (tx) => { await tx.exec('set local role service_role'); await tx.exec(sql); });
  for (const t of ['ledger_entries', 'month_checks', 'audit_log']) {
    for (const sql of [`update public.${t} set created_at = now()`, `delete from public.${t}`, `truncate public.${t} cascade`]) {
      await forbidden(w.sql(s.p.treasurer.login, sql));
      await forbidden(service(sql));
      await refused('NOT_ALLOWED', w.admin(sql));
    }
  }
  await refused('NOT_ALLOWED', w.admin(`insert into public.ledger_entries (id, society_id, entry_no, kind, amount_paise, category, method, happened_on, recorded_by)
    select id, society_id, entry_no, kind, amount_paise, category, method, happened_on, recorded_by from public.ledger_entries where society_id = $1
    on conflict (id) do update set amount_paise = 1`, [s.id]));
});

test('receipt numbers run 1, 2, 3 in each society, without gaps after a failed call', async () => {
  const [a, b] = [await w.fullSociety(), await w.fullSociety()];
  await a.earn(a.chairman.login);
  await refused('BAD_INPUT', a.earn(a.chairman.login, { p_amount_paise: 0 }));
  await b.earn(b.chairman.login);
  const k = await a.dues();
  const people = [a.p.member, a.p.neighbour, a.p.secretary, a.p.treasurer];
  const charges = await Promise.all(people.map((p) => a.charge(k, p)));
  await Promise.all(charges.map((c) => a.confirm(a.chairman.login, c.id)));
  assert.deepEqual((await a.ledger()).map((l) => l.entry_no), [1, 2, 3, 4, 5]);
  assert.deepEqual((await b.ledger()).map((l) => l.entry_no), [1]);
  await assert.rejects(w.admin(`insert into public.ledger_entries (society_id, entry_no, kind, amount_paise, category, method, happened_on, recorded_by)
    values ($1, 5, 'income', 1, 'other_income', 'cash', now(), $2)`, [a.id, a.chairman.member_id]), /ledger_entries_society_id_entry_no_key/);
});

test('categories are the fixed keys; amounts, dates, methods and photos are checked', async () => {
  const s = await w.fullSociety();
  const boss = s.p.treasurer.login;
  const spending = ['lift', 'water', 'electricity', 'cleaning', 'security', 'repair', 'garden', 'festival', 'salary', 'office', 'other'];
  const income = ['opening_balance', 'hall_rent', 'parking', 'interest', 'donation', 'sponsor', 'other_income'];
  for (const c of spending) { await s.spend(boss, { p_category: c }); await refused('BAD_INPUT', s.earn(boss, { p_category: c })); }
  for (const c of income) { await s.earn(boss, { p_category: c }); await refused('BAD_INPUT', s.spend(boss, { p_category: c })); }
  assert.deepEqual((await s.money(boss)).map((r) => r.title).sort(), [...spending, ...income].sort(), 'title is the category key');
  const tomorrow = new Date(Date.parse(today()) + 86_400_000).toISOString().slice(0, 10);
  for (const add of [s.spend, s.earn]) {
    for (const bad of [{ p_category: 'Lift repair' }, { p_category: null }, { p_amount_paise: 0 }, { p_amount_paise: -100 }, { p_amount_paise: null }, { p_method: 'gold' }, { p_method: null },
      { p_happened_on: tomorrow }, { p_happened_on: null }, { p_note: 'x'.repeat(501) }, { p_request_id: null }]) await refused('BAD_INPUT', add(boss, bad));
    await add(boss, { p_happened_on: today() });
  }
  for (const p_photo_path of ['a.jpg', `${s.id}/x.jpg`, `${s.id}/${uuid()}.exe`, `${uuid()}/${uuid()}.jpg`]) await refused('BAD_INPUT', s.spend(boss, { p_photo_path }));
  await assert.rejects(s.spend(boss, { p_amount_paise: 10.5 }), /invalid input syntax for type bigint/);
});

test('opening balance: officers only, main pot only, one at a time, and counted like other money', async () => {
  const [s, other] = [await w.fullSociety(), await w.fullSociety()];
  const { treasurer, secretary, low_secretary, member } = s.p;
  const open = (login, a = {}) => s.earn(login, { p_category: 'opening_balance', p_amount_paise: 12000000, ...a });
  const e = await s.event(low_secretary.login);
  await refused('NOT_ALLOWED', open(member.login));
  await refused('NOT_ALLOWED', open(low_secretary.login));
  await refused('BAD_INPUT', open(low_secretary.login, { p_event: e.id }));
  await refused('BAD_INPUT', open(treasurer.login, { p_event: e.id }));
  await refused('BAD_INPUT', s.spend(treasurer.login, { p_category: 'opening_balance' }));

  const p_request_id = uuid();
  assert.deepEqual(await open(treasurer.login, { p_request_id }), { entry_no: 1 });
  assert.deepEqual(await open(treasurer.login, { p_request_id }), { entry_no: 1 }, 'a double tap is not an error');
  await refused('ALREADY_DONE', open(treasurer.login));
  await refused('ALREADY_DONE', open(secretary.login, { p_amount_paise: 1 }));
  assert.deepEqual(await s.summary(member.login), { collected_paise: 12000000, spent_paise: 0, left_paise: 12000000 });
  const [row] = await s.money(member.login);
  assert.deepEqual([row.title, row.category, row.is_group], ['opening_balance', 'opening_balance', false]);
  assert.deepEqual(await other.earn(other.p.treasurer.login, { p_category: 'opening_balance' }), { entry_no: 1 }, 'each society has its own');

  // Typed wrong: reverse it, then one new one fits. The reversal itself does not count as an opening balance.
  await reverse(treasurer.login, (await s.ledger())[0], 'Wrong amount');
  assert.deepEqual(await open(treasurer.login, { p_request_id }), { entry_no: 1 }, 'a late retry does not bring it back');
  assert.deepEqual(await open(secretary.login, { p_amount_paise: 11000000 }), { entry_no: 3 });
  await refused('ALREADY_DONE', open(treasurer.login));
  assert.equal((await s.summary()).left_paise, 11000000);
});

test('list_money titles: the collection for charge income, the category for the rest', async () => {
  const s = await w.fullSociety();
  const k = await s.dues(s.chairman.login, { p_title: 'December maintenance' });
  await s.confirm(s.p.treasurer.login, (await s.charge(k, s.p.member)).id);
  await s.spend(s.p.treasurer.login, { p_category: 'garden' });
  for (const login of [s.p.treasurer.login, s.p.member.login]) {
    assert.deepEqual((await s.money(login)).map((r) => [r.kind, r.title]).sort(), [['expense', 'garden'], ['income', 'December maintenance']]);
  }
});

test('an event has its own pot of money', async () => {
  const s = await w.fullSociety();
  const boss = s.p.treasurer.login;
  const e = await s.event(s.chairman.login, { p_amount_paise: 50000 });
  await s.confirm(boss, (await s.charge(e.collection_id, s.p.member)).id);
  await s.spend(boss, { p_event: e.id, p_amount_paise: 30000, p_category: 'festival' });
  await s.earn(boss, { p_event: e.id, p_amount_paise: 5000, p_category: 'sponsor' });
  await s.earn(boss, { p_amount_paise: 100 });
  assert.deepEqual(await s.summary(s.p.member.login, e.id), { collected_paise: 55000, spent_paise: 30000, left_paise: 25000 });
  assert.deepEqual(await s.summary(), { collected_paise: 55100, spent_paise: 30000, left_paise: 25100 });
  assert.equal((await s.money(boss, e.id)).length, 3);
  // The totals equal the sum of the rows, for an officer and for a member who sees groups.
  for (const login of [boss, s.p.member.login]) {
    const rows = await s.money(login);
    const sum = (kind) => rows.filter((r) => r.kind === kind).reduce((n, r) => n + r.amount_paise, 0);
    assert.deepEqual({ collected_paise: sum('income'), spent_paise: sum('expense'), left_paise: sum('income') - sum('expense') }, await s.summary(login));
  }
});

test('month check: compares with the balance at the end of that month', async () => {
  const s = await w.fullSociety();
  const boss = s.p.treasurer.login;
  const before = lastMonth();
  await s.earn(boss, { p_amount_paise: 100000, p_happened_on: before });
  await s.earn(boss, { p_amount_paise: 7000 });
  const check = (a) => w.rpc(boss, 'save_month_check', { p_society: s.id, p_month: month, p_bank_paise: 90000, p_cash_paise: 10000, p_photo_path: null, ...a });
  const now = await check();
  assert.deepEqual([now.month, now.app_balance_paise, now.difference_paise, now.checked_by_name], [month, 107000, -7000, 'The treasurer']);
  const then = await check({ p_month: before });
  assert.deepEqual([then.month, then.app_balance_paise, then.difference_paise], [before, 100000, 0]);
  assert.equal((await check()).id, now.id, 'a second tap adds nothing');
  assert.equal((await w.rpc(s.p.member.login, 'list_month_checks', { p_society: s.id })).length, 2);
  const next = new Date(Date.parse(`${month}T00:00:00Z`) + 32 * 86_400_000).toISOString().slice(0, 8) + '01';
  for (const bad of [{ p_month: next }, { p_month: `${month.slice(0, 8)}02` }, { p_month: null }, { p_bank_paise: null }, { p_cash_paise: -1 }]) await refused('BAD_INPUT', check(bad));
  await check({ p_bank_paise: -5000 });  // an overdrawn account
});

// Rule 7: with names hidden, an ordinary member cannot learn which flats paid, from any table, function or file.
//
// The main test builds two societies that are the same in every way except WHICH flat paid, takes everything an ordinary
// member can read in each, and expects no difference at all.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createWorld, forbidden, refused, today, uuid } from './helpers.mjs';

let w;
before(async () => { w = await createWorld(); });
after(() => w.close());

const month = `${today().slice(0, 7)}-01`;

/** Everything this login can read about the society: all tables, all reading functions, all files. */
async function everything(s, login, collections, events) {
  const out = {};
  const tables = await w.admin(`
    select c.relname, string_agg(quote_ident(a.attname), ', ' order by a.attnum) as columns
    from pg_class c join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
    where c.relkind = 'r' and c.relnamespace = 'public'::regnamespace and has_column_privilege('authenticated', c.oid, a.attnum, 'SELECT') group by 1`);
  for (const t of tables) out[`table ${t.relname}`] = await w.sql(login, `select ${t.columns} from public.${t.relname}`);
  out['table storage.objects'] = await w.sql(login, 'select name, owner_id from storage.objects');
  const attempt = (name, args) => w.rpc(login, name, args).catch((e) => `refused: ${e.message}`);
  for (const f of w.signatures.values()) {
    if (!f.read_only) continue;
    const args = f.args.map((a) => (typeof a === 'string' ? JSON.parse(a) : a)[0]);
    if (args.includes('p_event')) for (const [i, e] of [...(args.includes('p_society') ? [null] : []), ...events].entries()) out[`${f.name} event ${i}`] = await attempt(f.name, args.includes('p_society') ? { p_society: s.id, p_event: e } : { p_event: e });
    else if (args.includes('p_collection')) for (const [i, k] of collections.entries()) out[`${f.name} ${i}`] = await attempt(f.name, { p_collection: k });
    else out[f.name] = await attempt(f.name, args.length ? { p_society: s.id } : {});
  }
  return out;
}

/** Ids and times differ between any two societies. Known ids become names, the rest becomes a mark; row order of plain table reads is ignored. */
async function comparable(s, seen) {
  const names = new Map([[s.id, 'SOCIETY'], [s.join_id, 'JOIN-ID']]);
  for (const f of await w.admin('select id, label from public.flats where society_id = $1', [s.id])) names.set(f.id, `flat ${f.label}`);
  for (const m of await w.admin('select m.id, m.user_id, m.full_name from public.members m where society_id = $1', [s.id])) {
    names.set(m.id, `member ${m.full_name}`);
    names.set(m.user_id, `login ${m.full_name}`);
  }
  for (const c of await w.admin('select c.id, f.label, k.title from public.charges c join public.flats f on f.id = c.flat_id join public.collections k on k.id = c.collection_id where c.society_id = $1', [s.id])) names.set(c.id, `charge ${c.label} ${c.title}`);
  const clean = (v) => {
    if (v instanceof Date) return 'time';
    if (Array.isArray(v)) return v.map(clean);
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).sort().map(([k, x]) => [k, clean(x)]));
    if (typeof v !== 'string') return v;
    if (/^\d{4}-\d\d-\d\d[T ]/.test(v)) return 'time';
    return v.replace(/[0-9a-f]{8}-[0-9a-f-]{27}|[A-HJKMNP-Z2-9]{8}/g, (id) => names.get(id) ?? (id.length === 8 ? id : 'some id'));
  };
  return Object.fromEntries(Object.entries(seen).map(([k, v]) => [k, k.startsWith('table') ? v.map((r) => JSON.stringify(clean(r))).sort() : clean(v)]));
}

/** The same story in every society; only the flat that "acts" is different. */
async function story(actor) {
  const s = await w.fullSociety({ name: 'Twin' });
  const waiting = await s.join({ role: 'treasurer', name: 'Unapproved treasurer', flat: '401', approve: false });
  const extra = await s.join({ name: 'Extra', flat: '501' });
  Object.assign(s.p, { waiting, extra });
  const { treasurer, secretary } = s.p;
  const who = s.p[actor];
  const twin = s.p[actor === 'extra' ? 'neighbour' : 'extra'];
  const e = await s.event(secretary.login, { p_title: 'Diwali', p_amount_paise: 50000 });
  const [paid, reversed, reported, excluded] = [await s.dues(treasurer.login, { p_title: 'Paid' }), await s.dues(treasurer.login, { p_title: 'Reversed' }),
    await s.dues(treasurer.login, { p_title: 'Reported' }), await s.dues(treasurer.login, { p_title: 'Excluded' })];
  const report = async (k, m = who) => w.rpc(m.login, 'report_payment', { p_charge: (await s.charge(k, m)).id, p_method: 'upi', p_reference: `UTR of ${m.flat}` });
  const confirm = async (k, m = who) => s.confirm(treasurer.login, (await s.charge(k, m)).id);
  await report(paid);
  await confirm(paid);
  await confirm(e.collection_id);
  await confirm(reversed);
  const wrong = (await s.ledger()).at(-1);
  await w.rpc(who.login, 'dispute_payment', { p_ledger: wrong.id });
  await w.rpc(treasurer.login, 'reverse_entry', { p_ledger: wrong.id, p_reason: `Cheque of ${who.flat} bounced` });
  await report(reported);
  await w.rpc(treasurer.login, 'reject_payment', { p_charge: (await s.charge(reported, who)).id });
  await report(reported);
  await w.rpc(treasurer.login, 'set_included', { p_charge: (await s.charge(excluded, who)).id, p_included: false });
  await confirm(excluded, twin);
  // A bill photo and a passbook photo. The passbook shows who paid.
  s.bill = `${s.id}/${uuid()}.jpg`;
  s.passbook = `${s.id}/${uuid()}.jpg`;
  for (const photo of [s.bill, s.passbook]) await w.sql(treasurer.login, `insert into storage.objects (bucket_id, name, owner_id) values ('proofs', $1, $2)`, [photo, treasurer.login]);
  await s.spend(treasurer.login, { p_photo_path: s.bill });
  await w.rpc(treasurer.login, 'save_month_check', { p_society: s.id, p_month: month, p_bank_paise: 5, p_cash_paise: 5, p_photo_path: s.passbook });
  return Object.assign(s, { collections: [paid, reversed, reported, excluded, e.collection_id], events: [e.id], paid, e });
}

test('two societies that differ only in who paid look the same to every ordinary member', async () => {
  const [one, two] = [await story('extra'), await story('neighbour')];
  const view = async (s, role) => comparable(s, await everything(s, s.p[role].login, s.collections, s.events));
  for (const role of ['member', 'low_secretary', 'waiting']) {
    const [a, b] = [await view(one, role), await view(two, role)];
    assert.ok(Object.keys(a).length > 35);
    assert.deepEqual(a, b, role);
    // There is something to see: the totals, the group rows and the bill.
    assert.equal(a.money_summary, undefined);
    assert.equal(a['money_summary event 0'].collected_paise, 150000);
    assert.ok(a['list_money event 0'].some((r) => r.is_group && r.homes_count === 1));
    assert.equal(a['table storage.objects'].length, 1);
  }
  // Proof that this comparison can find a leak: officers do see the difference.
  for (const role of ['treasurer', 'secretary']) assert.notDeepEqual(await view(one, role), await view(two, role));
});

test('hidden names: group rows carry nothing about single payments', async () => {
  const s = await story('extra');
  for (const role of ['member', 'low_secretary', 'waiting']) {
    const rows = await s.money(s.p[role].login);
    const groups = rows.filter((r) => r.is_group);
    assert.deepEqual(groups.map((g) => g.title).sort(), ['Diwali', 'Excluded', 'Paid'], 'one row for each collection, none for the reversed one');
    for (const g of groups) {
      const { id, title, amount_paise, homes_count, kind, is_group, reversed, can_reverse, ...rest } = g;
      assert.deepEqual([kind, homes_count, amount_paise, is_group, reversed, can_reverse], ['income', 1, 50000, true, false, false]);
      assert.deepEqual(new Set(Object.values(rest)), new Set([null]));
    }
    assert.ok(rows.filter((r) => !r.is_group).every((r) => r.kind === 'expense'));
    assert.deepEqual(await w.sql(s.p[role].login, 'select id from public.ledger_entries'), []);
    assert.equal((await w.sql(s.p[role].login, 'select id from public.charges')).length, s.collections.length, 'only the own flat');
    assert.equal((await w.rpc(s.p[role].login, 'list_month_checks', { p_society: s.id }))[0].photo_path, null);
  }
});

test('hidden names: the order of the rows does not show when somebody paid', async () => {
  const s = await w.fullSociety();
  const [first, second] = [await s.dues(s.chairman.login, { p_title: 'First' }), await s.dues(s.chairman.login, { p_title: 'Second' })];
  const order = async () => (await s.money(s.p.member.login)).map((r) => r.title);
  const pay = async (k, m) => s.confirm(s.chairman.login, (await s.charge(k, m)).id);
  await pay(second, s.p.neighbour);
  await s.spend(s.chairman.login);
  await pay(first, s.p.neighbour);
  assert.deepEqual(await order(), ['Second', 'First', 'repair']);
  await pay(second, s.p.secretary);
  assert.deepEqual(await order(), ['Second', 'First', 'repair']);
});

test('hidden names: trying things on a neighbour\'s charge gives the same answer whatever its state', async () => {
  const s = await story('extra');
  const probe = async (login, m) => {
    const { id, ledger_id } = await s.charge(s.paid, m);
    const answers = [];
    for (const [name, args] of [['report_payment', { p_method: 'cash', p_reference: null }], ['confirm_payment', { p_method: 'cash', p_reference: null, p_request_id: uuid() }], ['reject_payment', {}], ['set_included', { p_included: false }]]) {
      answers.push(await w.rpc(login, name, { p_charge: id, ...args }).then(() => 'ok', (e) => e.message));
    }
    answers.push(await w.rpc(login, 'dispute_payment', { p_ledger: ledger_id ?? uuid() }).then(() => 'ok', (e) => e.message));
    return answers;
  };
  for (const role of ['member', 'low_secretary', 'waiting']) {
    assert.deepEqual(await probe(s.p[role].login, s.p.extra), await probe(s.p[role].login, s.p.neighbour));
  }
});

test('payment messages go only to that flat and to officers', async () => {
  const s = await story('extra');
  const about = await w.admin(`select distinct u.full_name from public.notifications n join public.members u on u.user_id = n.user_id and u.society_id = n.society_id
    where n.society_id = $1 and n.type like 'payment%' and (n.params ->> 'flat' = '501') order by 1`, [s.id]);
  assert.deepEqual(about.map((r) => r.full_name), ['Chairman', 'Extra', 'The co_chairman', 'The secretary', 'The treasurer']);
});

test('people of the same flat see its dues; nobody else does', async () => {
  const s = await story('extra');
  const family = await s.join({ name: 'Family', flat: '501' });
  const dues = await w.rpc(family.login, 'my_dues', { p_society: s.id });
  assert.equal(dues.find((d) => d.title === 'Paid').state, 'paid');
  assert.deepEqual((await w.rpc(s.p.member.login, 'my_dues', { p_society: s.id })).map((d) => [d.flat_label, d.state]), Array(5).fill([s.p.member.flat, 'due']));
  assert.deepEqual((await w.rpc(s.p.member.login, 'list_charges', { p_collection: s.paid })).map((c) => c.is_mine), [true]);
});

test('names shown: every member sees names, and hiding them again closes everything at once', async () => {
  const s = await story('extra');
  const login = s.p.member.login;
  await refused('NOT_ALLOWED', s.settings({ p_show_unpaid_names: true }, login));
  await s.settings({ p_show_unpaid_names: true });
  const rows = await s.money(login);
  assert.ok(!rows.some((r) => r.is_group));
  assert.ok(rows.some((r) => r.flat_label === '501' && r.kind === 'income'));
  assert.ok(rows.every((r) => !r.can_reverse));
  assert.equal((await w.rpc(login, 'list_charges', { p_collection: s.paid })).length, 9);
  assert.ok((await w.sql(login, 'select id from public.charges')).length > 5);
  assert.equal((await w.rpc(login, 'list_month_checks', { p_society: s.id }))[0].photo_path, s.passbook);
  assert.equal((await w.sql(login, 'select name from storage.objects')).length, 2);
  assert.deepEqual(await w.sql(login, 'select id from public.ledger_entries'), [], 'the ledger table itself stays for officers');
  await s.settings();
  assert.ok((await s.money(login)).some((r) => r.is_group));
  assert.equal((await w.sql(login, 'select id from public.charges')).length, 5);
  assert.deepEqual(await w.sql(login, 'select name from storage.objects'), [{ name: s.bill }]);
});

test('hidden names: a passbook photo cannot be opened by passing it off as a bill', async () => {
  const s = await story('extra');
  const low = s.p.low_secretary.login;
  const files = async () => (await w.sql(low, 'select name from storage.objects')).map((r) => r.name);
  await forbidden(w.sql(low, 'select photo_path from public.month_checks'));
  const mine = await s.event(low);
  await s.spend(low, { p_event: mine.id, p_photo_path: s.passbook });  // suppose they got hold of the path anyway
  assert.deepEqual(await files(), [s.bill]);
  assert.deepEqual((await w.sql(s.p.member.login, 'select name from storage.objects')).map((r) => r.name), [s.bill]);
});

test('storage: who may upload, read, change and delete', async () => {
  const s = await w.fullSociety();
  const put = (login, name, bucket = 'proofs') => w.sql(login, 'insert into storage.objects (bucket_id, name, owner_id) values ($1, $2, $3)', [bucket, name, login]);
  const path = () => `${s.id}/${uuid()}.jpg`;
  const read = async (login) => (await w.sql(login, 'select name from storage.objects')).map((r) => r.name);
  for (const role of ['chairman', 'co_chairman', 'secretary', 'treasurer', 'low_secretary']) await put(s.p[role].login, path());
  await put(s.p.treasurer.login, `${s.id}/1767000000000-k3j2h1g0f9.jpg`);  // the app's fallback name
  await forbidden(put(s.p.member.login, path()));
  const boss = s.p.treasurer.login;
  await w.admin(`insert into storage.buckets (id, name) values ('other', 'other') on conflict do nothing`);
  await forbidden(put(boss, path(), 'other'));
  for (const bad of [`${uuid()}.jpg`, `${s.id}/a/${uuid()}.jpg`, `${s.id}/${uuid()}.exe`, `${s.id}/../${uuid()}.jpg`, `x${path()}`, `${s.id}/a.jpg`, '']) await forbidden(put(boss, bad));

  // A low_secretary sees their own upload, an ordinary member sees nothing until the bill is in the book.
  assert.equal((await read(s.p.low_secretary.login)).length, 1);
  assert.deepEqual(await read(s.p.member.login), []);
  assert.equal((await read(boss)).length, 6);
  const bill = path();
  await put(boss, bill);
  await s.spend(boss, { p_photo_path: bill, p_amount_paise: 900000 });
  assert.deepEqual(await read(s.p.member.login), [], 'a waiting expense is for officers');
  const [r] = await w.rpc(s.chairman.login, 'list_expense_requests', { p_society: s.id });
  await w.rpc(s.chairman.login, 'decide_expense', { p_expense: r.id, p_approve: true });
  assert.deepEqual(await read(s.p.member.login), [bill]);

  for (const login of [boss, s.chairman.login, s.p.member.login]) {
    assert.deepEqual(await w.sql(login, `update storage.objects set name = 'x' returning 1`), []);
    assert.deepEqual(await w.sql(login, 'delete from storage.objects returning 1'), []);
  }
  assert.deepEqual(await w.admin(`select public, file_size_limit::int as max, allowed_mime_types as types from storage.buckets where id = 'proofs'`), [{ public: false, max: 2097152, types: ['image/jpeg', 'image/png', 'image/webp'] }]);
  await w.rpc(s.chairman.login, 'remove_member', { p_member: s.p.treasurer.member_id });
  assert.deepEqual(await read(boss), [], 'not even own uploads after leaving');
});

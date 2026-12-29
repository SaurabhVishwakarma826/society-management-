// delete_my_account: the person disappears, the money history stays.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createWorld, refused } from './helpers.mjs';

let w;
before(async () => { w = await createWorld(); });
after(() => w.close());

const remove = (login) => w.rpc(login, 'delete_my_account');
/** Every table that still contains this text somewhere. */
const traces = async (text) => {
  const found = [];
  for (const { t } of await w.admin(`select oid::regclass::text as t from pg_class where relkind = 'r' and relnamespace in ('public'::regnamespace, 'private'::regnamespace, 'auth'::regnamespace)`)) {
    const [{ n }] = await w.admin(`select count(*)::int as n from ${t} x where x::text like '%' || $1 || '%'`, [text]);
    if (n) found.push(t);
  }
  return found.sort();
};

test('everything personal goes, in every society, and the money stays', async () => {
  const [a, b] = [await w.fullSociety({ name: 'A' }), await w.society({ name: 'B' })];
  const ann = await a.join({ name: 'Annapurna Joshi', flat: '801', phone: '9000000001', role: 'treasurer' });
  await a.join({ name: 'Annapurna Joshi', flat: '802', phone: '9000000002', login: ann.login });
  await b.join({ name: 'Annapurna Joshi', flat: '1', phone: '9000000003', login: ann.login });
  await w.rpc(ann.login, 'set_lang', { p_lang: 'mr' });
  await w.rpc(ann.login, 'set_show_phone', { p_member: ann.member_id, p_show: true });
  const open = await a.event(a.chairman.login, { p_visibility: 'open' });
  await w.rpc(ann.login, 'join_public_event', { p_event: open.id, p_name: 'Annapurna Joshi', p_people: 2 });
  await w.rpc(ann.login, 'request_join', { p_join_id: b.join_id, p_name: 'Annapurna Joshi', p_flat: '2', p_phone: '9000000004' });
  await w.rpc(ann.login, 'claim_invite', { p_code: 'WRONG' });
  const k = await a.dues();
  await a.confirm(a.chairman.login, (await a.charge(k, ann)).id);
  await a.confirm(ann.login, (await a.charge(k, a.p.member)).id);
  await a.spend(ann.login, { p_amount_paise: 900000 });
  await w.rpc(ann.login, 'dispute_payment', { p_ledger: (await a.ledger())[0].id });
  const ledger = await a.ledger();
  const summary = await a.summary();
  assert.ok((await traces('Annapurna')).length > 3);

  assert.equal(await remove(ann.login), null);
  assert.deepEqual(await traces('Annapurna'), []);
  for (const phone of ['9000000001', '9000000002', '9000000003', '9000000004']) assert.deepEqual(await traces(phone), []);
  assert.deepEqual(await traces(ann.login), []);
  assert.deepEqual(await a.ledger(), ledger);
  assert.deepEqual(await a.summary(), summary);
  assert.ok((await a.money()).some((r) => r.recorded_by === 'Deleted member'));
  assert.equal((await w.sql(a.p.member.login, 'select title from public.events')).length > 0, true);
});

test('a token that outlives the account opens nothing', async () => {
  const s = await w.fullSociety();
  const code = (await w.rpc(s.chairman.login, 'issue_invite', { p_member: (await s.list({ flat: '9' })).member_id })).code;
  await remove(s.p.member.login);
  const ghost = s.p.member.login;
  assert.deepEqual(await w.rpc(ghost, 'my_memberships'), []);
  for (const [name, args] of [['list_members', { p_society: s.id }], ['set_lang', { p_lang: 'en' }], ['preview_invite', { p_code: code }], ['preview_invite', { p_code: 'WRONG' }], ['claim_invite', { p_code: code }], ['delete_my_account', {}],
    ['request_join', { p_join_id: s.join_id, p_name: 'x', p_flat: '1', p_phone: null }],
    ['create_society', { p_name: 'x', p_address: null, p_city: null, p_my_name: 'x', p_flat: '1', p_phone: null }]]) {
    await refused('NOT_ALLOWED', w.rpc(ghost, name, args));
  }
});

test('the last admin must hand over first, unless nobody else has joined', async () => {
  const s = await w.society();
  const plain = await s.join({ flat: '2' });
  await refused('LAST_ADMIN', remove(s.chairman.login));
  assert.equal((await w.rpc(s.chairman.login, 'my_memberships')).length, 1, 'nothing was half deleted');
  const next = await s.join({ flat: '3', role: 'co_chairman', approve: false });
  await refused('LAST_ADMIN', remove(s.chairman.login));  // not approved yet
  await w.rpc(s.chairman.login, 'approve_powers', { p_member: next.member_id });
  await remove(s.chairman.login);
  await refused('LAST_ADMIN', remove(next.login));
  await remove(plain.login);
  await remove(next.login);  // now alone

  const alone = await w.society();
  await alone.list({ flat: '2' });
  await remove(alone.chairman.login);
});

test('an admin of two societies is stopped by either one, and then nothing is deleted in the other', async () => {
  const [a, b] = [await w.fullSociety(), await w.society()];
  const both = await a.join({ role: 'co_chairman', flat: '77', login: b.chairman.login });
  await b.join({ flat: '2' });
  await refused('LAST_ADMIN', remove(both.login));
  assert.equal((await w.rpc(both.login, 'my_memberships')).length, 2);
});

test('the flat stays in the next dues when its only person deletes the account', async () => {
  const s = await w.fullSociety();
  const family = await s.join({ name: 'Family', flat: s.p.neighbour.flat });
  await remove(s.p.member.login);
  await remove(family.login);
  const list = await w.rpc(s.chairman.login, 'list_members', { p_society: s.id });
  const left = list.filter((m) => m.full_name === 'Deleted member');
  assert.deepEqual(left.map((m) => [m.flat_label, m.role, m.joined]), [[s.p.member.flat, 'member', false]], 'only where no one else is listed');
  const k = await s.dues();
  assert.equal((await s.totals(k)).homes_total, 7);
  // The seat can be given to somebody new.
  const code = await s.code(s.p.member.member_id);
  assert.equal((await w.rpc(await w.person(), 'claim_invite', { p_code: code })).ok, true);
});

test('names of people who had already left are removed too, but not of a wrongly linked seat', async () => {
  const s = await w.fullSociety();
  const left = await s.join({ name: 'Vasudha Kale', flat: '601' });
  await w.rpc(s.chairman.login, 'remove_member', { p_member: left.member_id });
  assert.deepEqual(await traces('Vasudha'), ['join_requests', 'members', 'notifications']);
  // This login once took the seat of Girish by mistake.
  const girish = await s.join({ name: 'Girish Rane', flat: '602', login: left.login });
  await w.rpc(s.chairman.login, 'unlink_member', { p_member: girish.member_id });
  await remove(left.login);
  assert.deepEqual(await traces('Vasudha'), []);
  assert.ok((await traces('Girish')).includes('members'));
});

test('open events of a society with nobody left are cancelled', async () => {
  const s = await w.society();
  const [one, two] = [await s.join({ flat: '2' }), await s.join({ flat: '3' })];
  const e = await s.event(s.chairman.login, { p_visibility: 'open' });
  await remove(one.login);
  await remove(two.login);
  const seen = async () => (await w.rpc(await w.person(), 'list_public_events')).some((x) => x.event_id === e.id);
  assert.equal(await seen(), true);
  await remove(s.chairman.login);
  assert.equal(await seen(), false);
});

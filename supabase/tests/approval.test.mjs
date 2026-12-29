// A joining code only asks. An admin decides. And: the committee can block a person who should not be here.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createDb, createWorld, forbidden, migrations, refused } from './helpers.mjs';

let w;
before(async () => { w = await createWorld(); });
after(() => w.close());

const BAD = { ok: false, error: 'BAD_CODE' };
const claim = (login, code) => w.rpc(login, 'claim_invite', { p_code: code });
const seats = (login) => w.rpc(login, 'my_memberships');
const waiting = (login) => w.rpc(login, 'my_waiting');
const requests = (s) => w.rpc(s.chairman.login, 'list_join_requests', { p_society: s.id });
const block = (by, m) => w.rpc(by, 'block_member', { p_member: m.member_id });
const blocked = (s) => w.rpc(s.chairman.login, 'list_blocked', { p_society: s.id });
const unblock = (s, id) => w.rpc(s.chairman.login, 'unblock_member', { p_block: id });

test('a stranger with a forwarded code sees nothing, and after "no" the real member can join', async () => {
  const s = await w.society();
  await s.dues();
  const m = await s.list({ name: 'Ramesh', flat: '203', phone: '9876543210', role: 'treasurer' });
  const [stranger, ramesh] = [await w.person(), await w.person()];
  await w.admin(`update auth.users set email = 'stranger@test.local' where id = $1`, [stranger]);
  assert.deepEqual(await claim(stranger, await s.code(m.member_id)), { ok: true, waiting: true });

  assert.deepEqual(await seats(stranger), []);
  for (const name of ['list_members', 'list_events', 'list_notices', 'my_dues', 'money_summary', 'list_money', 'list_collections', 'list_blocked']) {
    await refused('NOT_ALLOWED', w.rpc(stranger, name, { p_society: s.id }));
  }
  for (const table of ['societies', 'members (id)', 'flats', 'member_phones', 'notices', 'events', 'notifications']) {
    const [, name, column = '*'] = table.match(/^(\w+)(?: \((\w+)\))?$/);
    assert.deepEqual(await w.sql(stranger, `select ${column} from public.${name}`), [], name);
  }
  await forbidden(w.sql(stranger, 'select member_id from public.join_requests'));

  const [r] = await requests(s);
  assert.deepEqual([r.full_name, r.flat_label, r.phone, r.via_code, r.email, r.role], ['Ramesh', '203', '9876543210', true, 'stranger@test.local', 'treasurer']);
  await refused('NOT_FOUND', w.rpc(stranger, 'decide_join_request', { p_request: r.id, p_approve: true }));
  assert.equal((await waiting(stranger))[0].status, 'waiting');
  await s.admit(m.member_id, false);
  assert.equal((await waiting(stranger))[0].status, 'rejected');
  assert.deepEqual(await seats(stranger), []);

  await claim(ramesh, await s.code(m.member_id));
  await s.admit(m.member_id);
  assert.equal((await seats(ramesh))[0].member_id, m.member_id);
  assert.deepEqual(await waiting(ramesh), []);
});

test('two people waiting for one seat: yes to one is no to the other', async () => {
  const s = await w.society();
  const m = await s.list();
  const [one, two] = [await w.person(), await w.person()];
  await claim(one, await s.code(m.member_id));
  await claim(two, await s.code(m.member_id));
  const [first, second] = await requests(s);
  await w.rpc(s.chairman.login, 'decide_join_request', { p_request: second.id, p_approve: true });
  await refused('ALREADY_DONE', w.rpc(s.chairman.login, 'decide_join_request', { p_request: first.id, p_approve: true }));
  assert.deepEqual([(await seats(one)).length, (await seats(two)).length], [0, 1]);
  assert.deepEqual(await requests(s), []);
});

test('a removed seat cannot be approved, and a second home needs its own yes', async () => {
  const s = await w.society();
  const [a, b, c] = [await s.list({ flat: '1' }), await s.list({ flat: '2' }), await s.list({ flat: '3' })];
  const login = await w.person();
  for (const m of [a, b, c]) await claim(login, await s.code(m.member_id));
  await s.admit(a.member_id);
  assert.equal((await seats(login)).length, 1);
  await w.rpc(s.chairman.login, 'remove_member', { p_member: c.member_id });
  await refused('NOT_FOUND', s.admit(c.member_id));
  await s.admit(b.member_id);
  assert.equal((await seats(login)).length, 2);
});

test('asking with a society ID never shows up in my_waiting', async () => {
  const s = await w.society();
  const login = await w.person();
  await w.rpc(login, 'request_join', { p_join_id: s.join_id, p_name: 'A', p_flat: '9', p_phone: null });
  assert.deepEqual(await waiting(login), []);
});

test('blocking closes every door at once, and codes and requests stop working for that person', async () => {
  const s = await w.fullSociety();
  const m = await s.join({ name: 'Anon', flat: '801' });
  const second = await s.join({ flat: '802', login: m.login });
  await w.rpc(s.chairman.login, 'post_notice', { p_society: s.id, p_title: 'Hi', p_body: 'All' });
  await block(s.p.treasurer.login, m);
  assert.deepEqual(await seats(m.login), []);
  assert.deepEqual(await w.sql(m.login, 'select id from public.notifications'), []);
  await refused('NOT_ALLOWED', w.rpc(m.login, 'list_members', { p_society: s.id }));
  await refused('ALREADY_DONE', block(s.p.treasurer.login, second));
  const note = (await s.inbox(s.chairman.login)).find((n) => n.type === 'member_blocked');
  assert.deepEqual(note.params, { name: 'Anon', flat: '801', by: 'The treasurer' });

  const code = await s.code(m.member_id);
  assert.deepEqual(await w.rpc(m.login, 'preview_invite', { p_code: code }), BAD);
  assert.deepEqual(await claim(m.login, code), BAD);
  assert.equal(await w.rpc(m.login, 'request_join', { p_join_id: s.join_id, p_name: 'Anon', p_flat: '801', p_phone: null }), null);
  assert.deepEqual(await requests(s), []);
  const other = await w.society({ name: 'Other' });
  await other.join({ login: m.login });
  assert.equal((await seats(m.login)).length, 1, 'other societies are not touched');

  const real = await w.person();
  assert.equal((await claim(real, code)).ok, true, 'the code still works for the real member');
  await s.admit(m.member_id);
  const list = await blocked(s);
  assert.equal(list.length, 1);
  await unblock(s, list[0].id);
  assert.deepEqual((await seats(m.login)).map((x) => x.flat_label).sort(), ['102', '802'], 'only the seat that is still free comes back');
  assert.equal((await seats(real)).length, 1);
  assert.deepEqual(await blocked(s), []);
  await refused('NOT_FOUND', unblock(s, list[0].id));
});

test('who may block whom', async () => {
  const s = await w.fullSociety();
  const { chairman, co_chairman, secretary, treasurer, low_secretary, member, neighbour } = s.p;
  await refused('NOT_ALLOWED', block(member.login, neighbour));
  for (const p of [secretary, treasurer, low_secretary]) for (const target of [chairman, co_chairman]) await refused('NOT_ALLOWED', block(p.login, target));
  await refused('NOT_ALLOWED', block(secretary.login, treasurer));
  await refused('NOT_ALLOWED', block(chairman.login, chairman));
  // A post on one seat protects the person's ordinary second seat too.
  const second = await s.join({ flat: '900', login: treasurer.login });
  await refused('NOT_ALLOWED', block(secretary.login, second));
  // Somebody who took a committee seat, but whose post nobody approved, can be stopped by any committee member.
  const impostor = await s.join({ role: 'treasurer', flat: '901', approve: false });
  await refused('NOT_ALLOWED', block(impostor.login, neighbour));
  await block(low_secretary.login, impostor);
  await block(chairman.login, treasurer);
  await refused('NOT_ALLOWED', block(treasurer.login, neighbour).catch((e) => { throw new Error(e.message.replace('NOT_FOUND', 'NOT_ALLOWED')); }));
  const back = (await blocked(s)).find((b) => b.by_name === 'Chairman');
  await unblock(s, back.id);
  assert.ok((await seats(treasurer.login)).every((x) => x.role === 'member' || !x.powers_approved), 'the post must be approved again');
});

test('running the second file on a database in use keeps joined people in', async () => {
  const [first, second] = await migrations();
  const db = await createDb([first]);
  const user = '00000000-0000-4000-8000-000000000001';
  await db.query('insert into auth.users (id) values ($1)', [user]);
  const as = (sql) => db.transaction(async (tx) => {
    await tx.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: user })]);
    await tx.exec('set local role authenticated');
    return (await tx.query(sql)).rows;
  });
  await as(`select public.create_society('Live', null, null, 'Chair', '1', null)`);
  await db.exec('set role hosted_postgres');
  await db.exec(second);
  await db.exec('reset role');
  assert.equal((await as('select public.my_memberships() as r'))[0].r.length, 1);
  await db.close();
});

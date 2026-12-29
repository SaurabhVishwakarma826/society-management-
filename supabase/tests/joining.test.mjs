// Rule 1: only a personal one-time code or an admin's approval gives access. And: powers wait for a second person.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createWorld, refused, uuid } from './helpers.mjs';

let w;
before(async () => { w = await createWorld(); });
after(() => w.close());

const BAD = { ok: false, error: 'BAD_CODE' };
const LOCKED = { ok: false, error: 'TOO_MANY_TRIES' };
const claim = (login, code) => w.rpc(login, 'claim_invite', { p_code: code });
const preview = (login, code) => w.rpc(login, 'preview_invite', { p_code: code });
const ask = (login, join_id, a = {}) => w.rpc(login, 'request_join', { p_join_id: join_id, p_name: 'Asker', p_flat: '909', p_phone: null, ...a });
const seats = (login) => w.rpc(login, 'my_memberships');
const tries = async (login) => (await w.admin(`select count(*)::int as n from private.tries where user_id = $1 and kind = 'code'`, [login]))[0].n;

test('a code links one person, once', async () => {
  const s = await w.society();
  const m = await s.list({ name: 'Sunita Patil', flat: '203' });
  const code = await s.code(m.member_id);
  const [sunita, thief] = [await w.person(), await w.person()];
  assert.deepEqual(await seats(sunita), []);
  assert.deepEqual(await preview(sunita, code), { ok: true, society_name: 'Shanti Nagar', full_name: 'Sunita Patil', flat_label: '203' });
  assert.deepEqual(await seats(sunita), [], 'looking is not joining');
  assert.deepEqual(await claim(sunita, code), { ok: true, waiting: true });
  assert.deepEqual(await seats(sunita), [], 'the code alone opens nothing');
  await s.admit(m.member_id);
  assert.equal((await seats(sunita)).length, 1);
  assert.deepEqual(await claim(thief, code), BAD);
  assert.deepEqual(await claim(sunita, code), BAD);
  assert.deepEqual(await preview(thief, code), BAD);
  assert.deepEqual(await seats(thief), []);
});

test('codes may be typed with spaces, dashes and small letters', async () => {
  const s = await w.society();
  const code = await s.code((await s.list()).member_id);
  assert.equal((await claim(await w.person(), ` ${code.slice(0, 4).toLowerCase()}-${code.slice(4)} `)).ok, true);
});

test('wrong, used, expired and cancelled codes give the same answer', async () => {
  const s = await w.society();
  const used = await s.code((await s.list()).member_id);
  await claim(await w.person(), used);
  const m = await s.list({ flat: '104' });
  const old = await s.code(m.member_id);
  const expired = await s.code(m.member_id);  // cancels "old"
  const [{ days }] = await w.admin(`select round(extract(epoch from expires_at - now()) / 86400)::int as days from public.invites where member_id = $1 and cancelled_at is null`, [m.member_id]);
  assert.equal(days, 7);
  await w.admin(`update public.invites set expires_at = now() - interval '1 second' where member_id = $1`, [m.member_id]);
  for (const code of ['ZZZZ2222', used, old, expired]) {
    const login = await w.person();
    assert.deepEqual(await preview(login, code), BAD);
    assert.deepEqual(await claim(login, code), BAD);
    assert.equal(await tries(login), 2);
  }
});

test('a new code cancels the old one, and the new one works', async () => {
  const s = await w.society();
  const m = await s.list();
  const first = await s.code(m.member_id);
  const second = await s.code(m.member_id);
  assert.deepEqual(await claim(await w.person(), first), BAD);
  assert.equal((await claim(await w.person(), second)).ok, true);
});

test('codes are stored only as a hash and look random', async () => {
  const s = await w.society();
  const m = await s.list();
  const codes = new Set();
  for (let i = 0; i < 40; i++) codes.add(await s.code(m.member_id));
  assert.equal(codes.size, 40);
  const stored = JSON.stringify(await w.admin(`select *, encode(code_hash, 'escape') as e, encode(code_hash, 'hex') as h from public.invites where member_id = $1`, [m.member_id]));
  const logs = JSON.stringify(await w.admin('select * from public.audit_log where society_id = $1', [s.id]));
  for (const code of codes) assert.ok(!stored.includes(code) && !logs.includes(code));
  const [{ letters }] = await w.admin(`select count(distinct c)::int as letters from generate_series(1, 200) i, unnest(string_to_array(private.random_code() || left(i::text, 0), null)) c`);
  assert.equal(letters, 31);
});

test('guessing stops after 5 wrong tries, and the count survives', async () => {
  const s = await w.society();
  const code = await s.code((await s.list()).member_id);
  const guesser = await w.person();
  for (const [i, bad] of ['AAAAAAAA', '', 'B', '0O1IL', 'x'.repeat(5000)].entries()) {
    assert.deepEqual(await (i % 2 ? preview : claim)(guesser, bad), BAD);
    assert.equal(await tries(guesser), i + 1);
  }
  assert.deepEqual(await preview(guesser, code), LOCKED);
  assert.deepEqual(await claim(guesser, code), LOCKED, 'even the right code is refused now');
  assert.deepEqual(await claim(guesser, null), LOCKED);
  assert.deepEqual(await seats(guesser), []);
  assert.equal((await preview(await w.person(), code)).ok, true, 'other people are not locked out');
  await w.admin(`update private.tries set tried_at = tried_at - interval '61 minutes' where user_id = $1`, [guesser]);
  assert.equal((await claim(guesser, code)).ok, true);
});

test('a right code does not wipe the count of wrong ones', async () => {
  const s = await w.society();
  const code = await s.code((await s.list()).member_id);
  const guesser = await w.person();
  for (let i = 0; i < 4; i++) await claim(guesser, 'WRONG222');
  assert.equal((await preview(guesser, code)).ok, true);
  await claim(guesser, 'WRONG222');
  assert.deepEqual(await claim(guesser, code), LOCKED);
});

test('knowing the society ID or a listed phone number opens nothing', async () => {
  const s = await w.society();
  const m = await s.list({ name: 'Sunita Patil', flat: '203', phone: '+91 98765 43210' });
  const stranger = await w.person();
  assert.equal(await ask(stranger, s.join_id, { p_name: 'Sunita Patil', p_flat: '203', p_phone: '9876543210' }), null);
  assert.deepEqual(await claim(stranger, s.join_id), BAD);
  assert.deepEqual(await claim(stranger, '+919876543210'), BAD);
  assert.deepEqual(await claim(stranger, m.member_id), BAD);
  assert.deepEqual(await seats(stranger), []);
  await refused('NOT_ALLOWED', w.rpc(stranger, 'list_members', { p_society: s.id }));
  assert.deepEqual(await w.sql(stranger, 'select id from public.societies'), []);
});

test('asking to join looks exactly the same for a real and a made-up society ID', async () => {
  const s = await w.society();
  const look = async (join_id) => {
    const login = await w.person();
    const replies = [];
    for (let i = 0; i < 7; i++) replies.push(await ask(login, join_id).then((r) => ({ r }), (e) => ({ e: e.message })));
    const rows = await w.sql(login, `select status, full_name, flat_label, phone, typed_join_id = $1 as same from public.join_requests`, [join_id]);
    const hidden = await w.sql(login, 'select society_id from public.join_requests').then(() => 'visible', () => 'hidden');
    const filter = await w.sql(login, 'select 1 from public.join_requests where society_id is null').then(() => 'visible', () => 'hidden');
    return { replies, rows, hidden, filter, inbox: await w.sql(login, 'select * from public.notifications') };
  };
  const real = await look(s.join_id);
  assert.deepEqual(real, await look('ZZZZZZZ9'));
  assert.deepEqual(real.replies, [...Array(5).fill({ r: null }), ...Array(2).fill({ e: 'TOO_MANY_TRIES' })]);
  assert.equal(real.rows.length, 1);
  assert.equal(real.hidden, 'hidden');
  assert.equal(real.filter, 'hidden');
});

test('an admin approves or rejects a request, once', async () => {
  const s = await w.society();
  const plain = await s.join({ flat: '102' });
  const [asker, other] = [await w.person(), await w.person()];
  await ask(asker, ` ${s.join_id.toLowerCase()} `, { p_name: 'Ravi', p_flat: ' 5 b ', p_phone: '9876543210' });
  await ask(other, s.join_id, { p_name: 'Fake' });
  const list = await w.rpc(s.chairman.login, 'list_join_requests', { p_society: s.id });
  assert.deepEqual(list.map((r) => [r.full_name, r.flat_label, r.phone]), [['Ravi', '5 b', '9876543210'], ['Fake', '909', null]]);
  assert.equal((await s.inbox(s.chairman.login)).filter((n) => n.type === 'join_request' && n.params.flat !== '102').length, 2);

  const decide = (login, request, approve) => w.rpc(login, 'decide_join_request', { p_request: request.id, p_approve: approve });
  await refused('NOT_ALLOWED', w.rpc(plain.login, 'list_join_requests', { p_society: s.id }));
  await refused('NOT_ALLOWED', decide(plain.login, list[0], true));
  await refused('NOT_FOUND', decide(asker, list[0], true));
  await decide(s.chairman.login, list[0], true);
  await decide(s.chairman.login, list[1], false);
  await refused('ALREADY_DONE', decide(s.chairman.login, list[0], true));
  await refused('ALREADY_DONE', decide(s.chairman.login, list[1], true));
  const [seat] = await seats(asker);
  assert.deepEqual([seat.role, seat.flat_label, seat.full_name], ['member', '5 b', 'Ravi']);
  assert.deepEqual(await seats(other), []);
  assert.deepEqual(await w.sql(other, 'select status from public.join_requests'), [{ status: 'rejected' }]);
});

test('approving somebody already on the list uses that seat, but gives no officer powers', async () => {
  const s = await w.society();
  const listed = await s.list({ name: 'Meena Shah', flat: 'B-12', role: 'treasurer' });
  const code = await s.code(listed.member_id);
  const meena = await w.person();
  await ask(meena, s.join_id, { p_name: ' meena shah', p_flat: 'b-12' });
  const [request] = await w.rpc(s.chairman.login, 'list_join_requests', { p_society: s.id });
  await w.rpc(s.chairman.login, 'decide_join_request', { p_request: request.id, p_approve: true });
  const [seat] = await seats(meena);
  assert.equal(seat.member_id, listed.member_id);
  assert.equal(seat.powers_approved, false);
  await refused('NOT_ALLOWED', s.earn(meena));
  assert.deepEqual(await claim(await w.person(), code), BAD, 'the unused code is dead');
});

test('a claimed post has no powers until ANOTHER admin approves', async () => {
  const s = await w.society();
  for (const role of ['chairman', 'co_chairman', 'secretary', 'low_secretary', 'treasurer']) {
    const m = await s.join({ role, flat: `6-${role}`.slice(0, 12), approve: false });
    const [seat] = await seats(m.login);
    assert.equal(seat.powers_approved, false);
    await refused('NOT_ALLOWED', s.spend(m.login));
    await refused('NOT_ALLOWED', s.event(m.login));
    await refused('NOT_ALLOWED', w.rpc(m.login, 'post_notice', { p_society: s.id, p_title: 'a', p_body: 'b' }));
    await refused('NOT_ALLOWED', w.rpc(m.login, 'issue_invite', { p_member: s.chairman.member_id }));
    await refused('NOT_ALLOWED', w.rpc(m.login, 'approve_powers', { p_member: m.member_id }));
    await refused('NOT_ALLOWED', w.rpc(m.login, 'list_expense_requests', { p_society: s.id }));
    assert.deepEqual(await w.sql(m.login, 'select id from public.audit_log'), []);
    const inbox = (await s.inbox(s.chairman.login)).filter((n) => n.params.flat === m.flat).map((n) => n.type).sort();
    assert.deepEqual(inbox, ['join_request', 'powers_needed']);
    await w.rpc(s.chairman.login, 'approve_powers', { p_member: m.member_id });
    await refused('ALREADY_DONE', w.rpc(s.chairman.login, 'approve_powers', { p_member: m.member_id }));
    await s.event(m.login).then(() => assert.notEqual(role, 'treasurer'), (e) => assert.deepEqual([role, e.message], ['treasurer', 'NOT_ALLOWED']));
  }
});

test('an admin cannot approve powers of their own second seat', async () => {
  const s = await w.society();
  const second = await s.join({ role: 'treasurer', flat: '777', login: s.chairman.login, approve: false });
  await refused('NOT_ALLOWED', w.rpc(s.chairman.login, 'approve_powers', { p_member: second.member_id }));
});

test('editing a person does not approve waiting powers', async () => {
  const s = await w.society();
  const m = await s.join({ role: 'secretary', flat: '55', approve: false });
  await w.rpc(s.chairman.login, 'update_member', { p_member: m.member_id, p_name: 'New name', p_flat: '55', p_phone: null, p_role: 'co_chairman', p_post_name: null, p_no_app: false });
  assert.equal((await seats(m.login))[0].powers_approved, false);
  await refused('NOT_ALLOWED', w.rpc(m.login, 'list_join_requests', { p_society: s.id }));
});

test('"not this person": unlinking closes the door, and the next code starts without powers', async () => {
  const s = await w.society();
  const m = await s.join({ role: 'secretary', flat: '55' });
  await w.rpc(s.chairman.login, 'post_notice', { p_society: s.id, p_title: 'Hi', p_body: 'All' });
  assert.ok((await w.sql(m.login, 'select id from public.notifications')).length > 0);
  await refused('ALREADY_JOINED', w.rpc(s.chairman.login, 'issue_invite', { p_member: m.member_id }));
  await w.rpc(s.chairman.login, 'unlink_member', { p_member: m.member_id });
  assert.deepEqual(await seats(m.login), []);
  assert.deepEqual(await w.sql(m.login, 'select id from public.notifications'), []);
  await refused('NOT_ALLOWED', w.rpc(m.login, 'list_members', { p_society: s.id }));
  await refused('ALREADY_DONE', w.rpc(s.chairman.login, 'unlink_member', { p_member: m.member_id }));
  const right = await w.person();
  assert.equal((await claim(right, await s.code(m.member_id))).waiting, true);
  await s.admit(m.member_id);
  assert.equal((await seats(right))[0].powers_approved, false);
});

test('a removed member loses access and an open code for them stops working', async () => {
  const s = await w.society();
  const gone = await s.join({ flat: '88', phone: '9999999999' });
  const listed = await s.list({ flat: '89' });
  const code = await s.code(listed.member_id);
  await w.rpc(s.chairman.login, 'remove_member', { p_member: gone.member_id });
  await w.rpc(s.chairman.login, 'remove_member', { p_member: listed.member_id });
  assert.deepEqual(await seats(gone.login), []);
  assert.deepEqual(await claim(await w.person(), code), BAD);
  await refused('NOT_FOUND', w.rpc(s.chairman.login, 'issue_invite', { p_member: gone.member_id }));
  assert.deepEqual(await w.admin('select * from public.member_phones where member_id = $1', [gone.member_id]), []);
  assert.equal((await w.rpc(s.chairman.login, 'list_members', { p_society: s.id })).length, 1);
});

test('one login may hold several flats and several societies', async () => {
  const [a, b] = [await w.society({ name: 'A' }), await w.society({ name: 'B' })];
  const one = await a.join({ flat: '1' });
  await a.join({ flat: '2', login: one.login });
  await b.join({ flat: '3', login: one.login });
  assert.deepEqual((await seats(one.login)).map((x) => [x.society.name, x.flat_label]), [['A', '1'], ['A', '2'], ['B', '3']]);
});

test('flats: spaces, hyphens and capitals do not make a second flat', async () => {
  const s = await w.society({ flat: 'A 101' });
  const m = await s.list({ flat: ' a101 ' });
  assert.equal(m.flat_id, s.chairman.flat_id);
  assert.equal((await s.list({ flat: 'A - 101' })).flat_id, s.chairman.flat_id);
  // The gap between two numbers matters: wing 1 flat 12 is not wing 11 flat 2.
  const wing1 = await s.list({ flat: '1-12' });
  assert.equal((await s.list({ flat: '1 12' })).flat_id, wing1.flat_id);
  assert.notEqual((await s.list({ flat: '11-2' })).flat_id, wing1.flat_id);
  assert.notEqual((await s.list({ flat: '112' })).flat_id, wing1.flat_id);
});

test('one person can make only 3 societies in an hour', async () => {
  const s = await w.society();
  const more = (n) => w.rpc(s.chairman.login, 'create_society', { p_name: `More ${n}`, p_address: null, p_city: null, p_my_name: 'X', p_flat: '1', p_phone: null });
  await more(1); await more(2);
  await refused('TOO_MANY_TRIES', more(3));
});

test('bad input is refused with a code, not a crash', async () => {
  const s = await w.society();
  const add = (a) => w.rpc(s.chairman.login, 'add_member', { p_society: s.id, p_name: 'X', p_flat: '1', p_phone: null, p_role: 'member', p_post_name: null, p_no_app: false, ...a });
  for (const a of [{ p_name: '  ' }, { p_name: null }, { p_name: 'x'.repeat(81) }, { p_flat: '' }, { p_flat: null }, { p_phone: 'call me' }, { p_phone: '123' }, { p_role: 'king' }, { p_role: null }]) {
    await refused('BAD_INPUT', add(a));
  }
  await refused('BAD_INPUT', ask(await w.person(), '   '));
  await refused('BAD_INPUT', s.settings({ p_upi_id: 'not a upi' }));
  await refused('BAD_INPUT', s.settings({ p_second_person_limit_paise: -1 }));
  await refused('BAD_INPUT', s.settings({ p_show_unpaid_names: null }));
  await refused('NOT_FOUND', w.rpc(s.chairman.login, 'issue_invite', { p_member: uuid() }));
  await refused('NOT_FOUND', w.rpc(s.chairman.login, 'issue_invite', { p_member: null }));
});

test('phones: admins and the person see them, others only when the person agrees', async () => {
  const s = await w.fullSociety();
  const m = await s.join({ name: 'Sunita', flat: '203', phone: '98765 43210' });
  const seen = async (login) => {
    const viaList = (await w.rpc(login, 'list_members', { p_society: s.id })).find((x) => x.id === m.member_id).phone;
    const viaTable = (await w.sql(login, 'select phone from public.member_phones where member_id = $1', [m.member_id]))[0]?.phone ?? null;
    assert.equal(viaList, viaTable);
    return viaList;
  };
  const number = '9876543210';
  assert.equal(await seen(s.chairman.login), number);
  assert.equal(await seen(m.login), number);
  for (const p of [s.p.secretary, s.p.treasurer, s.p.low_secretary, s.p.member]) assert.equal(await seen(p.login), null);
  await refused('NOT_ALLOWED', w.rpc(s.chairman.login, 'set_show_phone', { p_member: m.member_id, p_show: true }));
  await w.rpc(m.login, 'set_show_phone', { p_member: m.member_id, p_show: true });
  assert.equal(await seen(s.p.member.login), number);
  await w.rpc(m.login, 'set_show_phone', { p_member: m.member_id, p_show: false });
  assert.equal(await seen(s.p.member.login), null);
});

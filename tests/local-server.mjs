// A stand-in for Supabase, for testing on this computer only.
// It runs the real migration in an in-memory Postgres and answers the few HTTP calls supabase-js makes.
// Nothing is saved after it stops, passwords are not checked, and tokens are not signed: never put it on a network.
import { createHash, randomUUID } from 'node:crypto';
import { createServer } from 'node:http';

import { createDb } from '../supabase/tests/helpers.mjs';

const PORT = Number(process.env.PORT ?? 54399);
const db = await createDb();
const users = new Map();
const files = new Map();
const codes = new Map();
const { rows: procs } = await db.query(`
  select p.proname as name, p.proargnames as names, array(select format_type(x, null) from unnest(p.proargtypes) x) as types
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public'`);
const functions = new Map(procs.map((p) => [p.name, p]));

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
function session(user) {
  const expires_at = Math.floor(Date.now() / 1000) + 86400;
  const access_token = `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ sub: user.id, role: 'authenticated', exp: expires_at })}.local`;
  return { access_token, token_type: 'bearer', expires_in: 86400, expires_at, refresh_token: user.id, user };
}
async function addUser(email) {
  const user = { id: randomUUID(), aud: 'authenticated', role: 'authenticated', email, app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() };
  await db.query('insert into auth.users (id, email) values ($1, $2)', [user.id, email]);
  users.set(email, user);
  return user;
}
function caller(req) {
  try {
    const { sub } = JSON.parse(Buffer.from((req.headers.authorization ?? '').split('.')[1], 'base64url').toString());
    return sub ?? null;
  } catch {
    return null;
  }
}
const as = (sub, fn) =>
  db.transaction(async (tx) => {
    await tx.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify(sub ? { sub, role: 'authenticated' } : { role: 'anon' })]);
    await tx.exec(`set local role ${sub ? 'authenticated' : 'anon'}`);
    return fn(tx);
  });

async function handle(req, url, body) {
  const path = url.pathname;
  const json = () => (body.length ? JSON.parse(body.toString()) : {});
  if (path === '/auth/v1/signup') {
    const { email } = json();
    if (users.has(email)) return [422, { code: 'user_already_exists', message: 'User already registered' }];
    return [200, session(await addUser(email))];
  }
  // Stands in for the Google page: one button, then back to the app with a one-time code, as Supabase does.
  if (path === '/auth/v1/authorize') {
    const q = url.searchParams;
    if (q.get('provider') !== 'google' || !q.get('code_challenge') || !q.get('redirect_to')) return [400, { message: 'Bad sign-in request' }];
    if (!q.has('go')) {
      q.set('go', '1');
      return [200, `<meta name="viewport" content="width=device-width"><h1>Pretend Google</h1><p><a id="go" style="font-size:2em" href="${path}?${q}">Continue as google@test.local</a>`, 'text/html'];
    }
    const code = randomUUID();
    codes.set(code, { challenge: q.get('code_challenge'), method: (q.get('code_challenge_method') ?? 'plain').toLowerCase() });
    console.log(`sign-in returns to ${q.get('redirect_to')}`);
    return [302, '', 'text/plain', { location: `${q.get('redirect_to')}?code=${code}` }];
  }
  if (path === '/auth/v1/token' && url.searchParams.get('grant_type') === 'pkce') {
    const { auth_code, code_verifier } = json();
    const c = codes.get(auth_code);
    codes.delete(auth_code);
    const proof = c?.method === 's256' ? createHash('sha256').update(code_verifier ?? '').digest('base64url') : code_verifier;
    if (!c || proof !== c.challenge) return [400, { code: 'bad_code_verifier', message: 'code challenge does not match previously saved code verifier' }];
    return [200, session(users.get('google@test.local') ?? (await addUser('google@test.local')))];
  }
  if (path === '/auth/v1/token') {
    const { email, refresh_token } = json();
    const user = email ? users.get(email) : [...users.values()].find((u) => u.id === refresh_token);
    return user ? [200, session(user)] : [400, { code: 'invalid_credentials', message: 'Invalid login credentials' }];
  }
  if (path === '/auth/v1/user') return [200, [...users.values()].find((u) => u.id === caller(req)) ?? null];
  if (path === '/auth/v1/logout') return [204, null];

  const rpc = path.match(/^\/rest\/v1\/rpc\/(\w+)$/)?.[1];
  if (rpc) {
    const args = json();
    const f = functions.get(rpc);
    const keys = Object.keys(args);
    const list = keys.map((k, i) => {
      const at = f?.names?.indexOf(k) ?? -1;
      return at < 0 ? null : `${k} => $${i + 1}::text::${f.types[at]}`;
    });
    if (!f || list.includes(null)) return [404, { code: 'PGRST202', message: `No function ${rpc}(${keys})` }];
    const values = keys.map((k) => {
      const v = args[k];
      if (v === null) return null;
      if (Array.isArray(v)) return `{${v.join(',')}}`;
      return typeof v === 'object' ? JSON.stringify(v) : String(v);
    });
    const { rows } = await as(caller(req), (tx) => tx.query(`select public.${rpc}(${list.join(', ')}) as r`, values));
    return [200, rows[0].r === '' ? null : rows[0].r];
  }

  const sign = path.match(/^\/storage\/v1\/object\/sign\/proofs\/(.+)$/)?.[1];
  if (sign && req.method === 'POST') {
    const { rows } = await as(caller(req), (tx) => tx.query(`select 1 from storage.objects where bucket_id = 'proofs' and name = $1`, [sign]));
    return rows.length ? [200, { signedURL: `/object/sign/proofs/${sign}?token=local` }] : [400, { statusCode: '404', error: 'not_found', message: 'Object not found' }];
  }
  if (sign) return files.has(sign) ? [200, files.get(sign).body, files.get(sign).type] : [404, null];
  const up = path.match(/^\/storage\/v1\/object\/proofs\/(.+)$/)?.[1];
  if (up && req.method === 'POST') {
    await as(caller(req), (tx) => tx.query(`insert into storage.objects (bucket_id, name) values ('proofs', $1)`, [up]));
    files.set(up, { body, type: req.headers['content-type'] });
    console.log(`photo stored: ${Math.round(body.length / 1024)} KB, ${req.headers['content-type']}`);
    return [200, { Id: randomUUID(), Key: `proofs/${up}` }];
  }
  return [404, { message: `The local server does not answer ${req.method} ${path}` }];
}

createServer(async (req, res) => {
  const cors = {
    'access-control-allow-origin': '*',
    'access-control-allow-headers': '*, authorization, apikey, content-type, x-client-info, x-supabase-api-version, x-upsert, cache-control, content-profile',
    'access-control-allow-methods': '*',
  };
  if (req.method === 'OPTIONS') return res.writeHead(204, cors).end();
  const parts = [];
  for await (const p of req) parts.push(p);
  let status, out, type, headers;
  try {
    [status, out, type, headers] = await handle(req, new URL(req.url, 'http://x'), Buffer.concat(parts));
  } catch (e) {
    status = 400;
    out = { code: e.code ?? 'ERR', message: e.message, details: e.detail ?? null, hint: null };
  }
  if (status >= 400) console.log(`${status} ${req.method} ${req.url} ${out?.message ?? ''}`);
  res.writeHead(status, { ...cors, ...headers, 'content-type': type ?? 'application/json' });
  res.end(status === 204 ? undefined : type ? out : JSON.stringify(out));
}).listen(PORT, '127.0.0.1', () => console.log(`Local test server ready on http://127.0.0.1:${PORT}`));

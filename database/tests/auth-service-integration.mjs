import assert from 'node:assert/strict';
import { createHmac, randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const database = 'rpg_security_auth_integration';
function sql(query) {
  const result = spawnSync('docker', ['exec', '-i', 'rpg-security-verification-db', 'psql', '-X', '-q', '-v', 'ON_ERROR_STOP=1', '-U', 'postgres', '-d', database], { input: query, encoding: 'utf8', maxBuffer: 4e6 });
  if (result.status !== 0) throw new Error(result.stderr);
  return result.stdout;
}
if (process.argv[2] === 'setup') {
  sql(readFileSync(`${root}/database/tests/local-auth-storage-bootstrap.sql`, 'utf8'));
  sql('GRANT anon,authenticated TO authenticator;');
  for (const name of readdirSync(`${root}/supabase/migrations`).filter((name) => name.endsWith('.sql')).sort()) {
    try { sql(readFileSync(`${root}/supabase/migrations/${name}`, 'utf8')); }
    catch (error) { throw new Error(`Integration migration ${name}: ${error.message}`); }
  }
  console.log('Application migrations installed in isolated real-Auth database.');
} else if (process.argv[2] === 'test') {
  // Local-only gateway models the /auth/v1 and /rest/v1 boundaries without Kong.
  const gateway = createServer(async (request, response) => {
    try {
      const auth = request.url.startsWith('/auth/v1/');
      const path = request.url.replace(auth ? '/auth/v1' : '/rest/v1', '');
      const body = [];
      for await (const chunk of request) body.push(chunk);
      const headers = { ...request.headers }; delete headers.host; delete headers['content-length'];
      const result = await fetch(`http://127.0.0.1:${auth ? 3090 : 3091}${path}`, {
        method: request.method, headers, ...(!['GET','HEAD'].includes(request.method) ? { body: Buffer.concat(body) } : {}), signal: AbortSignal.timeout(8000),
      });
      response.writeHead(result.status, { 'content-type': result.headers.get('content-type') ?? 'application/json', ...(result.headers.has('retry-after') ? { 'retry-after': result.headers.get('retry-after') } : {}) });
      response.end(Buffer.from(await result.arrayBuffer()));
    } catch { response.writeHead(502); response.end('{}'); }
  });
  await new Promise((resolve) => gateway.listen(3088, '127.0.0.1', resolve));
  process.env.SUPABASE_URL = 'http://127.0.0.1:3088';
  process.env.SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_local_verification';
  const { buildApp } = await import('../../backend/src/create-app.ts');
  const app = buildApp({ nodeEnv: 'test' });
  const users = [];
  const systems = [];
  const call = async (path, method = 'GET', body, token) => {
    const response = await fetch(`http://127.0.0.1:3088${path}`, { method, headers: { 'content-type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
    return { status: response.status, data: await response.json() };
  };
  function totp(secret) {
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
    let bits = '';
    for (const character of secret.replace(/=+$/, '').toUpperCase()) bits += alphabet.indexOf(character).toString(2).padStart(5, '0');
    const key = Buffer.from(bits.match(/.{8}/g).map((byte) => parseInt(byte, 2)));
    const counter = Buffer.alloc(8); counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
    const hash = createHmac('sha1', key).update(counter).digest();
    return String((hash.readUInt32BE(hash.at(-1) & 15) & 0x7fffffff) % 1_000_000).padStart(6, '0');
  }
  try {
    assert.equal((await app.inject('/readyz')).statusCode, 200);
    const email = `security-${randomUUID()}@example.invalid`;
    const signup = await call('/auth/v1/signup', 'POST', { email, password: 'Local-verification-password-42', data: { display_name: 'Local verification' } });
    assert.equal(signup.status, 200, `Local signup failed (${signup.status}): ${signup.data.msg ?? signup.data.message ?? signup.data.error}`);
    const first = signup.data.access_token; const user = signup.data.user.id;
    assert.match(user, /^[a-f0-9-]{36}$/); users.push(user);
    assert.equal((await app.inject({ url: '/api/v1/me/profile', headers: { authorization: `Bearer ${first}` } })).statusCode, 200);
    assert.equal((await call('/rest/v1/user_profiles?select=user_id', 'GET', undefined, first)).data.length, 1);
    const factor = await call('/auth/v1/factors', 'POST', { factor_type: 'totp', friendly_name: 'Local verification' }, first);
    assert.equal(factor.status, 200, `TOTP enrollment failed (${factor.status}): ${factor.data.msg ?? factor.data.message}`);
    const challenge = await call(`/auth/v1/factors/${factor.data.id}/challenge`, 'POST', {}, first);
    const invalid = await call(`/auth/v1/factors/${factor.data.id}/verify`, 'POST', { challenge_id: challenge.data.id, code: 'not-a-code' }, first);
    assert.ok(invalid.status >= 400, 'Invalid MFA verification must not create an elevated session');
    const fresh = await call(`/auth/v1/factors/${factor.data.id}/challenge`, 'POST', {}, first);
    const verified = await call(`/auth/v1/factors/${factor.data.id}/verify`, 'POST', { challenge_id: fresh.data.id, code: totp(factor.data.totp.secret) }, first);
    assert.equal(verified.status, 200, `TOTP verification failed (${verified.status}): ${verified.data.msg ?? verified.data.message}`);
    const token = verified.data.access_token;
    assert.equal(JSON.parse(Buffer.from(token.split('.')[1], 'base64url')).aal, 'aal2');
    assert.equal((await app.inject({ url: '/api/v1/me/profile', headers: { authorization: `Bearer ${first}` } })).statusCode, 403);
    assert.deepEqual((await call('/rest/v1/user_profiles?select=user_id', 'GET', undefined, first)).data, []);
    assert.equal((await app.inject({ url: '/api/v1/me/profile', headers: { authorization: `Bearer ${token}` } })).statusCode, 200);
    const profile = await call('/rest/v1/rpc/update_my_account_profile', 'POST', { p_patch: { display_name: '\t Updated name \n' } }, token);
    assert.equal(profile.status, 200); assert.equal(profile.data.profile.display_name, 'Updated name');
    assert.equal((await call(`/rest/v1/user_profiles?user_id=eq.${user}`, 'PATCH', { username_change_used: false }, token)).status, 403);
    assert.equal((await call(`/rest/v1/user_profiles?user_id=eq.${user}`, 'PATCH', { phone: '+5511999999999' }, token)).status, 403);
    assert.equal((await app.inject({ method: 'PATCH', url: '/api/v1/me/profile', headers: { authorization: `Bearer ${token}` }, payload: { phone: '+5511999999999' } })).statusCode, 403);
    const system = randomUUID(); systems.push(system);
    sql(`INSERT INTO public.game_systems(id,slug,name,owner_user_id) VALUES('${system}','integration-${system}','Local integration','${user}');`);
    assert.equal((await call(`/rest/v1/game_systems?id=eq.${system}`, 'DELETE', undefined, token)).status, 403);
    assert.equal((await app.inject({ method: 'DELETE', url: `/api/v1/game-systems/${system}`, headers: { authorization: `Bearer ${token}` } })).statusCode, 403);
    const recipient = randomUUID(); users.push(recipient);
    sql(`INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES('${recipient}','recipient-${recipient}@example.invalid','{}');`);
    for (let i = 0; i < 30; i++) assert.equal((await call('/rest/v1/rpc/send_direct_message', 'POST', { p_recipient_user_id: recipient, p_content: 'Local quota verification' }, token)).status, 200);
    assert.equal((await call('/rest/v1/rpc/send_direct_message', 'POST', { p_recipient_user_id: recipient, p_content: 'Must be blocked' }, token)).status, 429);
    assert.equal((await app.inject({ method: 'POST', url: `/api/v1/direct-messages/${recipient}`, headers: { authorization: `Bearer ${token}` }, payload: { content: 'Must be blocked' } })).statusCode, 429);
    assert.equal((await call(`/auth/v1/factors/${factor.data.id}`, 'DELETE', undefined, token)).status, 200);
    const passwordLogin = await call('/auth/v1/token?grant_type=password', 'POST', { email, password: 'Local-verification-password-42' });
    assert.equal(passwordLogin.status, 200);
    assert.equal((await app.inject({ url: '/api/v1/me/profile', headers: { authorization: `Bearer ${passwordLogin.data.access_token}` } })).statusCode, 200);
    sql(`UPDATE public.users SET is_active=false WHERE id='${user}';`);
    assert.equal((await app.inject({ url: '/api/v1/me/profile', headers: { authorization: `Bearer ${token}` } })).statusCode, 403);
    const recovery = await app.inject({ url: '/api/v1/me/account', headers: { authorization: `Bearer ${token}` } });
    assert.equal(recovery.statusCode, 200); assert.equal(recovery.json().is_active, false); assert.deepEqual(recovery.json().owned_systems, []);
    console.log(JSON.stringify({ realAuth: true, realPostgREST: true, readiness: true, passwordLoginWithoutMfa: true, enrolledAal1Denied: true, totpVerified: true, apiAal2Accepted: true, mfaDisabledAndPasswordLoginRestored: true, directDeletionDenied: true, phoneConfirmationPreserved: true, directRpcQuota: '30 allowed / 31st rejected', apiQuotaStatus: 429, inactiveRecovery: true }));
  } finally {
    if (systems.length) sql(`DELETE FROM public.game_systems WHERE id IN (${systems.map((id) => `'${id}'`).join(',')});`);
    if (users.length) sql(`DELETE FROM auth.users WHERE id IN (${users.map((id) => `'${id}'`).join(',')});`);
    await app.close();
    await new Promise((resolve) => gateway.close(resolve));
  }
} else throw new Error('Usage: auth-service-integration.mjs setup | test (test uses node --import tsx).');

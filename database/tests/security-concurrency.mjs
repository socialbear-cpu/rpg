import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
const run = promisify(execFile);
const container = 'rpg-security-verification-db';
const database = 'rpg_security_verification';
const owner = 'af600000-0000-4000-8000-000000000001';
const user = 'af600000-0000-4000-8000-000000000002';
const system = 'af600000-0000-4000-8000-000000000003';
async function sql(query) {
  return (await run('docker', ['exec', container, 'psql', '-X', '-q', '-t', '-A', '-v', 'ON_ERROR_STOP=1', '-v', 'VERBOSITY=verbose', '-U', 'postgres', '-d', database, '-c', query], { maxBuffer: 1024 * 1024 })).stdout.trim();
}
const claims = `SET LOCAL ROLE authenticated; SELECT set_config('request.jwt.claim.sub','${user}',true); SELECT set_config('request.jwt.claims','{"role":"authenticated","sub":"${user}","aal":"aal2"}',true);`;
try {
  await sql(`INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES('${owner}','concurrent-owner@test.invalid','{}'),('${user}','concurrent-user@test.invalid','{}');
    INSERT INTO public.game_systems(id,slug,name,owner_user_id,is_public,access_password_hash) VALUES('${system}','security-concurrency','Concurrency fixture','${owner}',false,extensions.crypt('local-fixture-password',extensions.gen_salt('bf',4)));`);
  const outcomes = await Promise.all(Array.from({ length: 45 }, async () => {
    try { await sql(`BEGIN; ${claims} SELECT private.consume_write_quota('messages'); COMMIT;`); return 'allowed'; }
    catch (error) { if (error.stderr?.includes('PT429')) return 'limited'; throw error; }
  }));
  assert.equal(outcomes.filter((value) => value === 'allowed').length, 30);
  assert.equal(outcomes.filter((value) => value === 'limited').length, 15);
  assert.equal(await sql(`SELECT request_count FROM private.request_quotas WHERE user_id='${user}' AND bucket='messages'`), '30');
  const attempts = await Promise.all(Array.from({ length: 8 }, async () => {
    const output = await sql(`BEGIN; ${claims} SELECT public.join_game_system_with_password('${system}','incorrect-password')->>'status'; COMMIT;`);
    return output.split('\n').at(-1);
  }));
  assert.equal(attempts.filter((value) => value === 'invalid_password').length, 5);
  assert.equal(attempts.filter((value) => value === 'rate_limited').length, 3);
  assert.equal(await sql(`SELECT failure_count FROM private.system_password_attempts WHERE user_id='${user}' AND game_system_id='${system}'`), '5');
  console.log(JSON.stringify({ quota: { allowed: 30, limited: 15 }, password: { incorrect: 5, limited: 3 }, independentTransactions: 53 }));
} finally {
  await sql(`DELETE FROM public.game_systems WHERE id='${system}'; DELETE FROM auth.users WHERE id IN ('${owner}','${user}');`);
}

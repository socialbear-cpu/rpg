import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { buildManagementRollout } from '../management-rollout.mjs';

// Run only against a disposable restoration of the pre-management schema.
const database = process.env.RPG_TEST_DATABASE;
assert.match(database ?? '', /^rpg_phase5_tests_schema_restore_[a-z0-9_]+$/);
const { default: pg } = await import(pathToFileURL(process.env.RPG_TEST_PG_MODULE).href);
const client = new pg.Client({ host: '127.0.0.1', port: Number(process.env.RPG_TEST_PG_PORT ?? 55439), user: 'postgres', database });
await client.connect();
try {
  await client.query('CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions');
  // The schema-only copy deliberately excludes Auth triggers. Emulate this
  // provider interface locally; these statements are never sent to production.
  await client.query(`CREATE TRIGGER sync_app_user AFTER INSERT OR UPDATE ON auth.users FOR EACH ROW EXECUTE FUNCTION public.sync_auth_user_to_app_user();
    INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES
    ('fa100000-0000-4000-8000-000000000001','legacy-owner@test.invalid','{}'),
    ('fa100000-0000-4000-8000-000000000002','legacy-player@test.invalid','{}');
    INSERT INTO public.game_systems(id,slug,name,owner_user_id,is_public,access_password_hash) VALUES
    ('fa200000-0000-4000-8000-000000000001','legacy-public','Legacy public','fa100000-0000-4000-8000-000000000001',true,NULL),
    ('fa200000-0000-4000-8000-000000000002','legacy-private','Legacy private','fa100000-0000-4000-8000-000000000001',false,'synthetic_hash');
    INSERT INTO public.characters(id,user_id,game_system_id,character_name) VALUES
    ('fa300000-0000-4000-8000-000000000001','fa100000-0000-4000-8000-000000000002','fa200000-0000-4000-8000-000000000001','Legacy player');
    UPDATE public.character_wallets SET balance=23 WHERE character_id='fa300000-0000-4000-8000-000000000001';`);
  await client.query(buildManagementRollout(process.cwd()));
  await client.query(readFileSync('database/migrations/077_system_management_polish.sql', 'utf8'));
  assert.ok((await client.query("SELECT to_regprocedure('private.active_user_id()') helper")).rows[0].helper, 'Management requires an active-account identity helper on the legacy schema');
  assert.equal((await client.query("SELECT has_function_privilege('anon','private.active_user_id()','EXECUTE') allowed")).rows[0].allowed, false);
  assert.equal((await client.query('SELECT private.active_user_id() id')).rows[0].id, null);
  assert.equal((await client.query("SELECT access_mode FROM public.game_systems WHERE slug='legacy-private'")).rows[0].access_mode, 'password');
  assert.equal(Number((await client.query("SELECT balance FROM public.character_wallets WHERE character_id='fa300000-0000-4000-8000-000000000001'")).rows[0].balance), 23);
  await client.query(`BEGIN;
    SELECT set_config('request.jwt.claims','{"sub":"fa100000-0000-4000-8000-000000000001","aal":"aal1"}',true);`);
  assert.equal((await client.query('SELECT private.active_user_id() id')).rows[0].id, 'fa100000-0000-4000-8000-000000000001');
  await client.query("INSERT INTO auth.mfa_factors(id,user_id,status) VALUES(gen_random_uuid(),'fa100000-0000-4000-8000-000000000001','verified')");
  assert.equal((await client.query('SELECT private.active_user_id() id')).rows[0].id, null);
  await client.query(`SELECT set_config('request.jwt.claims','{"sub":"fa100000-0000-4000-8000-000000000001","aal":"aal2"}',true)`);
  assert.equal((await client.query('SELECT private.active_user_id() id')).rows[0].id, 'fa100000-0000-4000-8000-000000000001');
  await client.query("UPDATE public.users SET is_active=false WHERE id='fa100000-0000-4000-8000-000000000001'");
  assert.equal((await client.query('SELECT private.active_user_id() id')).rows[0].id, null);
  await client.query('ROLLBACK');
  await client.query('SET ROLE authenticated');
  assert.equal((await client.query('SELECT id,access_mode,access_revision,modules,modules_revision FROM public.game_systems')).rowCount, 0);
  const membership = (await client.query('SELECT public.get_my_system_memberships() data')).rows[0].data;
  assert.deepEqual(membership.memberships, []);
  await client.query('RESET ROLE');
  console.log('PASS atomic legacy upgrade, preserved data, optional MFA, inactive-account guard and authenticated read contracts');
  await client.query("DELETE FROM auth.users WHERE id IN ('fa100000-0000-4000-8000-000000000001','fa100000-0000-4000-8000-000000000002')");
  for (const name of readdirSync('supabase/tests').filter(name => /^(06[0-9]|0[789][0-9])_/.test(name)).sort()) {
    try { await client.query(readFileSync('supabase/tests/' + name, 'utf8')); }
    catch (error) { throw new Error(`${name}: ${error.message}`, { cause: error }); }
    console.log('PASS ' + name);
  }
} finally { await client.end(); }

import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {resolve,isAbsolute} from 'node:path';
import {pathToFileURL} from 'node:url';
const source=process.env.RPG_TEST_PG_MODULE;
if(!source)throw Error('Set RPG_TEST_PG_MODULE to the existing local pg client.');
const module=await import(isAbsolute(source)?pathToFileURL(source).href:source),Client=module.default?.Client??module.Client;
const database=process.env.RPG_TEST_DATABASE??'rpg_phase5_tests_polish_upgrade';
const port=Number(process.env.RPG_TEST_PG_PORT??55439);
if(!/^rpg_phase5_tests_[a-z0-9_]+$/.test(database)||!Number.isInteger(port)||port<1024||port>65535)throw Error('Only disposable local phase5 test databases are allowed.');
const config={host:'127.0.0.1',port,user:'postgres'};
const admin=new Client({...config,database:'postgres'});await admin.connect();
try{
 if((await admin.query('SELECT 1 FROM pg_database WHERE datname=$1',[database])).rowCount)throw Error('Refuse overwriting existing database.');
 await admin.query('CREATE DATABASE '+database);
}finally{await admin.end();}
const client=new Client({...config,database});await client.connect();
const migration=readFileSync('database/migrations/077_system_management_polish.sql','utf8');
const body=migration.replace(/^BEGIN;\s*/,'').replace(/COMMIT;\s*$/,'');
const poll='public.manage_community_participation(text,uuid,uuid,jsonb)';
const store='private.manage_store_administration(text,uuid,uuid,jsonb)';
async function definition(signature){return(await client.query('SELECT pg_get_functiondef($1::regprocedure) source',[signature])).rows[0].source;}
try{
 await client.query(readFileSync('database/tests/local-auth-storage-bootstrap.sql','utf8'));
 for(const name of readdirSync('supabase/migrations').filter(n=>n.endsWith('.sql')&&n<'20261208212725').sort())await client.query(readFileSync(resolve('supabase/migrations',name),'utf8'));
 for(const [signature,needle,replacement] of [
  ['public.manage_system_settings(text,uuid,uuid,jsonb)',"IF p_payload ? 'search' AND", "IF p_payload ? 'search'  AND"],
  ['private.capture_system_audit()',"THEN 'expire_invite'", "THEN  'expire_invite'"],
  [poll,"VALUES(p_system,'poll',poll.id,actor,p_action,poll.revision,v_data->'poll')", "VALUES(p_system,'poll',poll.id,actor,p_action,poll.revision,v_data->'poll') /* VALUES(p_system,'poll',poll.id,actor,p_action,poll.revision,v_data->'poll') */"],
 ]){
  await client.query('BEGIN');
  const original=await definition(signature);assert(original.includes(needle));
  await client.query(original.replace(needle,replacement));
  const beforePoll=await definition(poll),beforeStore=await definition(store);
  await client.query('SAVEPOINT attempt');
  await assert.rejects(client.query(body),/Management polish precondition failed/);
  await client.query('ROLLBACK TO SAVEPOINT attempt');
  assert.equal(await definition(poll),beforePoll);assert.equal(await definition(store),beforeStore);
  await client.query('ROLLBACK');
 }
 console.log('PASS: missing validation, late audit drift and duplicate replacement fail atomically');
 await client.query('BEGIN');
 const fixture=readFileSync('supabase/tests/097_poll_editorial_privacy.test.sql','utf8').split('CREATE TEMP TABLE closed')[0].replace(/^BEGIN;\s*/,'');
 await client.query(fixture);await client.query('RESET ROLE');
 const before=(await client.query("SELECT snapshot FROM private.community_participation_history WHERE action='save_poll'")).rows[0].snapshot;
 assert(Object.hasOwn(before,'own_choice'));
 const votes=(await client.query('SELECT * FROM private.community_votes')).rows;
 await client.query(body);
 assert.deepEqual((await client.query("SELECT snapshot FROM private.community_participation_history WHERE action='save_poll'")).rows[0].snapshot,before);
 assert.deepEqual((await client.query('SELECT * FROM private.community_votes')).rows,votes);
 await client.query("SET LOCAL ROLE authenticated;SELECT public.manage_community_participation('close_poll','f4200000-0000-4000-8000-000000000001',(SELECT id FROM poll_id),'{\"expected_revision\":2}');RESET ROLE");
 const closed=(await client.query("SELECT snapshot FROM private.community_participation_history WHERE action='close_poll'")).rows[0].snapshot;
 assert(!Object.hasOwn(closed,'own_choice'));assert(!Object.hasOwn(closed,'own_vote_revision'));assert.equal(closed.total_votes,1);
 await client.query('ROLLBACK');
 console.log('PASS: upgrade preserves historical snapshots and private votes; new close snapshot omits vote state');
 await client.query(migration);
 for(const file of ['097_poll_editorial_privacy','098_invitation_filtered_pages_isolation','099_stock_history_balances']){
  await client.query(readFileSync('supabase/tests/'+file+'.test.sql','utf8'));console.log('PASS: '+file);
 }
}finally{await client.end();}
